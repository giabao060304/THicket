import { Injectable } from '@nestjs/common';
import { STAFF_DIRECTORY_ROLES } from '../../../common/constants/system-roles';
import { StaffDuty } from '../../../common/enums/booking.enums';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { lockBookingMatch } from '../../../common/utils/booking-inventory';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import type { ListAssignmentsDto, ShiftDto } from '../dtos/request/staff-assignment.dto';
import { assignmentListSelect, staffAssignmentSelect } from '../dtos/response/staff-assignment-response.dto';
import { resolveShiftSchedule } from '../shift-schedule';

const shiftTransactionOptions = { maxWait: 5_000, timeout: 20_000 };

@Injectable()
export class StaffAssignmentsRepository {
  constructor(
    private readonly prisma: PrismaService, private readonly audit: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  list(query: ListAssignmentsDto, owner?: string) {
    return this.prisma.staffAssignment.findMany({
      where: { userId: owner ?? query.userId, matchId: query.matchId, duty: query.duty,
        ...(query.upcoming && { cancelledAt: null, endsAt: { gt: new Date() } }),
        id: query.cursor ? { gt: query.cursor } : undefined },
      orderBy: { id: 'asc' }, take: query.limit + 1, select: assignmentListSelect,
    });
  }

  async gates(matchId: string, limit: number, cursor?: string) {
    const match = await this.prisma.match.findUnique({ where: { id: matchId }, select: { stadiumId: true } });
    if (!match) return [];
    return this.prisma.gate.findMany({
      where: { stadiumId: match.stadiumId, active: true, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: { id: true, name: true, code: true },
    });
  }

  async save(matchId: string, data: ShiftDto, actorId: string, id?: string) {
    const windows = resolveShiftSchedule(data);
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, matchId);
      const previous = id ? await tx.staffAssignment.findUnique({
        where: { id, matchId, cancelledAt: null }, select: staffAssignmentSelect,
      }) : null;
      if (id && !previous) throw OperationsExceptions.assignmentNotFound();

      const staffIds = [...new Set([data.userId, ...(previous ? [previous.userId] : [])])].map((userId) => userId.toLowerCase()).sort();
      for (const userId of new Set(staffIds)) {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
      }
      const user = await tx.user.findUnique({
        where: { id: data.userId, status: 'ACTIVE', deletedAt: null,
          userRolesByUser: { some: { role: { code: { in: STAFF_DIRECTORY_ROLES } } } } },
        select: { id: true },
      });
      if (!user) throw OperationsExceptions.staffIneligible();
      if (data.duty === StaffDuty.CHECK_IN || data.gateId) {
        const gate = data.gateId && await tx.gate.findUnique({
          where: { id: data.gateId, stadiumId: match.stadiumId, active: true }, select: { id: true },
        });
        if (!gate) throw OperationsExceptions.gateInvalid();
      }
      const overlap = await tx.staffAssignment.findFirst({
        where: {
          userId: data.userId, cancelledAt: null, id: id ? { not: id } : undefined,
          OR: windows.map(({ startsAt, endsAt }) => ({ AND: [
            { OR: [{ startsAt: null }, { startsAt: { lt: endsAt } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: startsAt } }] },
          ] })),
        }, select: { id: true },
      });
      if (overlap) throw OperationsExceptions.shiftOverlaps();
      const entries = windows.map((window) => ({ ...window, matchId, userId: data.userId, duty: data.duty, gateId: data.gateId ?? null }));
      const [first, ...rest] = entries;
      const changed = previous && (previous.userId !== first.userId || previous.duty !== first.duty || previous.gateId !== first.gateId ||
        previous.startsAt?.getTime() !== first.startsAt.getTime() || previous.endsAt?.getTime() !== first.endsAt.getTime());
      const updated = id ? await tx.staffAssignment.update({ where: { id }, select: staffAssignmentSelect,
        data: { ...first, ...(changed && { clockedInAt: null, clockedOutAt: null }) } }) : null;
      const additional = id ? rest : entries;
      const created = additional.length ? await tx.staffAssignment.createManyAndReturn({ data: additional, select: staffAssignmentSelect }) : [];
      const results = [...(updated ? [updated] : []), ...created].sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
      const result = results[0];
      await this.audit.record(tx, {
        actorId, entityType: 'staff-assignment', entityId: result.id, action: id ? 'ASSIGNMENT_UPDATED' : 'ASSIGNMENT_CREATED',
        details: { before: previous ? { userId: previous.userId, duty: previous.duty, gateId: previous.gateId } : null,
          after: { userId: result.userId, duty: result.duty, gateId: result.gateId, period: result.period,
            shifts: results.map((shift) => ({ id: shift.id, startsAt: shift.startsAt!.toISOString(), endsAt: shift.endsAt!.toISOString() })) } },
      });
      await this.notifications.enqueue(tx, { userId: result.userId, title: 'Lịch làm việc', body: 'Bạn có một ca làm việc được cập nhật.',
        key: 'assignment:' + result.id + ':' + result.updatedAt.toISOString(), email: true });
      if (previous && previous.userId !== result.userId) {
        await this.notifications.enqueue(tx, { userId: previous.userId, title: 'Thay đổi phân công', body: 'Ca làm việc đã được chuyển cho nhân viên khác.',
          key: 'assignment:reassigned:' + result.id + ':' + result.updatedAt.toISOString() });
      }
      return { ...result, assignmentCount: results.length };
    }, shiftTransactionOptions);
  }

  async clock(id: string, actorId: string, entering: boolean) {
    const location = await this.prisma.staffAssignment.findUnique({ where: { id, userId: actorId }, select: { matchId: true } });
    if (!location) throw OperationsExceptions.assignmentNotFound();

    return this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const shift = await tx.staffAssignment.findUnique({ where: { id, userId: actorId, cancelledAt: null,
        user: { status: 'ACTIVE', deletedAt: null, userRolesByUser: { some: { role: { code: { in: STAFF_DIRECTORY_ROLES } } } } },
      }, select: staffAssignmentSelect });
      if (!shift) throw OperationsExceptions.assignmentNotFound();
      const now = new Date();
      if (entering && (!shift.startsAt || !shift.endsAt || now < shift.startsAt || now >= shift.endsAt)) {
        throw OperationsExceptions.shiftOutsideHours();
      }
      const checkedIn = !!shift.clockedInAt && !shift.clockedOutAt;
      if (entering === checkedIn) return shift;
      const result = await tx.staffAssignment.update({ where: { id }, select: staffAssignmentSelect,
        data: entering ? { clockedInAt: now, clockedOutAt: null } : { clockedOutAt: now } });
      await this.audit.record(tx, { actorId, entityType: 'staff-assignment', entityId: id,
        action: entering ? 'STAFF_SHIFT_STARTED' : 'STAFF_SHIFT_ENDED', details: { duty: shift.duty, matchId: shift.matchId } });
      return result;
    }, shiftTransactionOptions);
  }

  async find(id: string) {
    const assignment = await this.prisma.staffAssignment.findUnique({ where: { id }, select: staffAssignmentSelect });
    if (!assignment) throw OperationsExceptions.assignmentNotFound();
    return assignment;
  }

  async cancel(id: string, actorId: string) {
    const location = await this.find(id);
    return this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const updated = await tx.staffAssignment.updateMany({ where: { id, cancelledAt: null }, data: { cancelledAt: new Date() } });
      if (updated.count) {
        const assignment = await tx.staffAssignment.findUniqueOrThrow({ where: { id }, select: { userId: true } });
        await this.audit.record(tx, { actorId, entityType: 'staff-assignment', entityId: id, action: 'ASSIGNMENT_CANCELLED' });
        await this.notifications.enqueue(tx, { userId: assignment.userId, title: 'Hủy ca làm việc', body: 'Ca làm việc đã bị hủy.',
          key: 'assignment:cancelled:' + id, email: true });
      }
    });
  }
}
