import { Injectable } from '@nestjs/common';
import { EmailState } from '../../../common/enums/operations.enums';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { notificationSelect } from '../dtos/response/notification-response.dto';

export interface NotificationEvent { userId: string; key: string; title: string; body: string; email?: boolean }

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string, limit: number, cursor?: string) {
    return this.prisma.notification.findMany({
      where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      cursor: cursor ? { id: cursor } : undefined, skip: cursor ? 1 : 0, take: limit + 1,
      select: notificationSelect,
    });
  }

  mark(userId: string, id?: string) {
    return this.prisma.notification.updateMany({
      where: { userId, id, readAt: null }, data: { readAt: new Date() },
    });
  }

  owns(userId: string, id: string) {
    return this.prisma.notification.findUnique({ where: { id, userId }, select: { id: true } });
  }

  async enqueue(tx: Prisma.TransactionClient, events: NotificationEvent[]) {
    const recipients = await tx.user.findMany({
      where: { id: { in: events.map(({ userId }) => userId) }, deletedAt: null },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    const users = new Map(recipients.map((user) => [user.id, user]));
    return tx.notification.createMany({
      data: events.flatMap(({ userId, key, title, body, email }) => {
        const user = users.get(userId);
        if (!user) return [];
        const emailTo = email && user.emailVerifiedAt ? user.email : null;
        return [{ userId, eventKey: key, title, body, emailTo,
          emailState: emailTo ? EmailState.PENDING : EmailState.SKIPPED,
          nextAttemptAt: emailTo ? new Date() : null }];
      }),
      skipDuplicates: true,
    });
  }

  enqueueBatch(events: NotificationEvent[]) {
    return this.prisma.$transaction((tx) => this.enqueue(tx, events));
  }

  failed(limit: number, cursor?: string) {
    return this.prisma.notification.findMany({
      where: { emailState: EmailState.FAILED, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
      select: { ...notificationSelect, userId: true, emailAttempts: true, emailError: true, emailState: true },
    });
  }

  retry(id: string) {
    return this.prisma.notification.updateMany({
      where: { id, emailState: EmailState.FAILED, emailTo: { not: null } },
      data: { emailState: EmailState.PENDING, emailAttempts: 0, nextAttemptAt: new Date(), emailError: null, claimedAt: null },
    });
  }

  async claim() {
    const now = new Date();
    const stale = new Date(now.getTime() - 5 * 60_000);
    await this.prisma.notification.updateMany({
      where: { emailState: EmailState.SENDING, claimedAt: { lte: stale }, emailAttempts: { gte: 5 } },
      data: { emailState: EmailState.FAILED, emailError: 'DELIVERY_TIMEOUT' },
    });
    return this.prisma.$queryRaw<{ id: string; emailTo: string; title: string; body: string; emailAttempts: number }[]>`
      UPDATE notifications AS n SET email_state = ${EmailState.SENDING}, claimed_at = ${now},
        email_attempts = n.email_attempts + 1, updated_at = ${now}
      WHERE n.id IN (
        SELECT id FROM notifications WHERE email_to IS NOT NULL AND email_attempts < 5 AND (
          (email_state = ${EmailState.PENDING} AND next_attempt_at <= ${now})
          OR (email_state = ${EmailState.SENDING} AND claimed_at <= ${stale})
        ) ORDER BY created_at LIMIT 10 FOR UPDATE SKIP LOCKED
      )
      RETURNING id, email_to AS "emailTo", title, body, email_attempts AS "emailAttempts"
    `;
  }

  finish(id: string, attempts: number, sent: boolean) {
    const nextAttemptAt = sent || attempts >= 5 ? null : new Date(Date.now() + attempts * 60_000);
    return this.prisma.notification.updateMany({
      where: { id, emailAttempts: attempts, emailState: EmailState.SENDING },
      data: {
        emailState: sent ? EmailState.SENT : nextAttemptAt ? EmailState.PENDING : EmailState.FAILED,
        claimedAt: null, nextAttemptAt, sentAt: sent ? new Date() : null, emailError: sent ? null : 'DELIVERY_FAILED',
      },
    });
  }
}
