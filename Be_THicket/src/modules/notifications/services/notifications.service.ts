import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { getMailConfig } from '../../../config/auth-integrations.config';
import type { Prisma } from '../../../generated/prisma/client';
import type { SendNotificationDto } from '../dtos/request/send-notification.dto';
import { NotificationsRepository, type NotificationEvent } from '../repositories/notifications.repository';

@Injectable()
export class NotificationsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly config = getMailConfig();
  private readonly mailer = this.config ? createTransport({
    url: this.config.url, requireTLS: true, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  }) : undefined;
  private timer?: NodeJS.Timeout;
  private delivery?: Promise<void>;

  constructor(private readonly repository: NotificationsRepository) {}

  onApplicationBootstrap(): void {
    if (this.mailer) this.timer = setInterval(() => {
      this.delivery ??= this.deliver().catch(() => this.logger.error('Notification delivery worker failed.'))
        .finally(() => { this.delivery = undefined; });
    }, 15_000).unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.delivery;
  }

  async enqueue(tx: Prisma.TransactionClient, event: NotificationEvent): Promise<void> {
    await this.repository.enqueue(tx, [event]);
  }

  async enqueueBatch(tx: Prisma.TransactionClient, events: NotificationEvent[]): Promise<void> {
    if (events.length) await this.repository.enqueue(tx, events);
  }

  async list(userId: string, { limit, cursor }: CursorPageDto) {
    return toCursorPage(await this.repository.list(userId, limit, cursor), limit);
  }

  async mark(userId: string, id?: string) {
    const result = await this.repository.mark(userId, id);
    if (id && !result.count && !(await this.repository.owns(userId, id))) throw OperationsExceptions.notificationNotFound();
    return { updated: result.count };
  }

  async send({ eventId, userIds, title, body, email }: SendNotificationDto) {
    const result = await this.repository.enqueueBatch(userIds.map((id) => {
      const userId = id.toLowerCase();
      return { userId, key: 'manual:' + eventId.toLowerCase() + ':' + userId, title, body, email };
    }));
    return { queued: result.count };
  }

  async failed({ limit, cursor }: CursorPageDto) {
    return toCursorPage(await this.repository.failed(limit, cursor), limit);
  }

  async retry(id: string) {
    const result = await this.repository.retry(id);
    if (!result.count) throw OperationsExceptions.notificationNotFound();
    return { queued: result.count };
  }

  private async deliver() {
    if (!this.config || !this.mailer) return;
    for (const job of await this.repository.claim()) {
      let sent = false;
      try {
        await this.mailer.sendMail({
          from: this.config.from, to: job.emailTo, subject: job.title, text: job.body,
          messageId: '<notification-' + job.id + '@thicket.local>',
        });
        sent = true;
      } catch {
        this.logger.warn('Email delivery failed for notification ' + job.id);
      }
      await this.repository.finish(job.id, job.emailAttempts, sent);
    }
  }
}
