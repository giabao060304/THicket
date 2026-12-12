import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MatchState, StaffDuty, TicketState } from '../../../common/enums/booking.enums';
import { CheckInReason } from '../../../common/enums/operations.enums';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { lockBookingMatch, readBookingInteger } from '../../../common/utils/booking-inventory';
import { activeShift } from '../../../common/utils/staff-access';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import type { CreateCheckInDto, ListCheckInsDto } from '../dtos/request/check-in.dto';
import { checkInSelect } from '../dtos/response/check-in-response.dto';

const gateSection = { select: { gateId: true, stand: { select: { gateId: true } } } } as const;

@Injectable()
export class CheckInsRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService) {}

  list({ matchId, gateId, limit, cursor }: ListCheckInsDto, staffId?: string) {
    return this.prisma.ticketCheckIn.findMany({
      where: { matchId, gateId, staffId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      cursor: cursor ? { id: cursor } : undefined, skip: cursor ? 1 : 0, take: limit + 1, select: checkInSelect,
    });
  }

  stats(matchId: string) {
    return this.prisma.ticketCheckIn.groupBy({ by: ['gateId'], where: { matchId, success: true },
      _count: { _all: true }, orderBy: { gateId: 'asc' } });
  }

  create(body: CreateCheckInDto, staffId: string) {
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, body.matchId);
      const now = new Date();
      const gate = await tx.gate.findUnique({
        where: { id: body.gateId, stadiumId: match.stadiumId, active: true }, select: { id: true },
      });
      if (!gate) throw OperationsExceptions.gateInvalid();
      const assignment = await tx.staffAssignment.findFirst({
        where: { ...activeShift(now), matchId: match.id, gateId: gate.id, userId: staffId, duty: StaffDuty.CHECK_IN },
        select: { id: true },
      });
      if (!assignment) throw OperationsExceptions.checkInForbidden();
      const log = async (reason: CheckInReason | null, ticketId?: string) => {
        const event = await tx.ticketCheckIn.create({
          data: { ticketId, matchId: match.id, gateId: gate.id, staffId, success: reason === null, reason },
          select: checkInSelect,
        });
        await this.audit.record(tx, {
          actorId: staffId, entityType: 'ticket', entityId: ticketId ?? null,
          action: reason ? 'CHECK_IN_FAILED' : 'CHECK_IN_CONFIRMED', result: reason ? 'FAILURE' : 'SUCCESS',
          details: { matchId: match.id, gateId: gate.id, reason },
        });
        return event;
      };
      const credential = body.credential.trim();
      const qr = /^THICKET:([A-Z0-9_-]{6,64})\.([A-Za-z0-9_-]{43})$/.exec(credential);
      const code = qr ? qr[1] : /^[A-Z0-9_-]{6,64}$/i.test(credential) ? credential.toUpperCase() : '';
      if (!code) return log(CheckInReason.INVALID_TICKET);
      const ticket = await tx.ticket.findUnique({
        where: { code }, select: { id: true, qrTokenHash: true, status: true,
          orderItem: { select: { order: { select: { matchId: true } }, matchSection: { select: { section: gateSection } } } },
          matchSeat: { select: { seat: { select: { row: { select: { section: gateSection } } } } } },
        },
      });
      if (!ticket || (qr && !this.verifyProof(qr[2], ticket.qrTokenHash))) return log(CheckInReason.INVALID_TICKET);
      if (ticket.orderItem.order.matchId !== match.id) return log(CheckInReason.WRONG_MATCH, ticket.id);
      const section = ticket.orderItem.matchSection?.section ?? ticket.matchSeat?.seat.row.section;
      if ((section?.gateId ?? section?.stand.gateId) !== gate.id) return log(CheckInReason.WRONG_GATE, ticket.id);
      if (ticket.status === TicketState.USED) return log(CheckInReason.ALREADY_USED, ticket.id);
      if (ticket.status !== TicketState.ISSUED) return log(CheckInReason.TICKET_UNAVAILABLE, ticket.id);

      const settings = await tx.setting.findMany({
        where: { key: { in: ['check_in.opens_before_seconds', 'check_in.closes_after_seconds'] } },
        select: { key: true, value: true },
      });
      const opening = readBookingInteger(settings, 'check_in.opens_before_seconds', 7200, 86_400, 0);
      const closing = readBookingInteger(settings, 'check_in.closes_after_seconds', 7200, 86_400, 0);
      if (!match.stadium.active || (match.status !== MatchState.PUBLISHED && match.status !== MatchState.IN_PROGRESS) ||
        now.getTime() < match.kickoffAt.getTime() - opening * 1000 ||
        now.getTime() >= match.kickoffAt.getTime() + closing * 1000) {
        return log(CheckInReason.OUTSIDE_WINDOW, ticket.id);
      }
      const changed = await tx.ticket.updateMany({
        where: { id: ticket.id, status: TicketState.ISSUED }, data: { status: TicketState.USED, usedAt: now },
      });
      return log(changed.count ? null : CheckInReason.TICKET_UNAVAILABLE, ticket.id);
    });
  }

  private verifyProof(proof: string, expected: string): boolean {
    if (!/^[a-f0-9]{64}$/i.test(expected)) return false;
    return timingSafeEqual(createHash('sha256').update(proof).digest(), Buffer.from(expected, 'hex'));
  }
}
