import { Injectable } from '@nestjs/common';
import { STAFF_DIRECTORY_ROLES } from '../../../common/constants/system-roles';
import { supportWorkScope } from '../../../common/utils/staff-access';
import { SupportState } from '../../../common/enums/operations.enums';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import type { CreateSupportDto, ListSupportDto, SupportStatusDto } from '../dtos/request/support.dto';
import { supportMessageSelect, supportSelect } from '../dtos/response/support-response.dto';

const transitions: Record<SupportState, readonly SupportState[]> = {
  [SupportState.OPEN]: [SupportState.IN_PROGRESS, SupportState.ESCALATED, SupportState.CLOSED],
  [SupportState.IN_PROGRESS]: [SupportState.ESCALATED, SupportState.RESOLVED, SupportState.CLOSED],
  [SupportState.ESCALATED]: [SupportState.IN_PROGRESS, SupportState.RESOLVED, SupportState.CLOSED],
  [SupportState.RESOLVED]: [SupportState.OPEN, SupportState.CLOSED],
  [SupportState.CLOSED]: [SupportState.OPEN],
};

@Injectable()
export class SupportRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService, private readonly notifications: NotificationsService) {}

  list(query: ListSupportDto, scope: Prisma.SupportRequestWhereInput) {
    return this.prisma.supportRequest.findMany({
      where: { ...scope, status: query.status, category: query.category },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      cursor: query.cursor ? { id: query.cursor } : undefined, skip: query.cursor ? 1 : 0,
      take: query.limit + 1, select: supportSelect,
    });
  }

  async get(id: string, scope: Prisma.SupportRequestWhereInput) {
    const item = await this.prisma.supportRequest.findFirst({ where: { id, ...scope }, select: supportSelect });
    if (!item) throw OperationsExceptions.supportNotFound();
    return item;
  }

  async messages(id: string, scope: Prisma.SupportRequestWhereInput, limit: number, cursor?: string) {
    await this.get(id, scope);
    return this.prisma.supportMessage.findMany({ where: { requestId: id, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: supportMessageSelect });
  }

  async order(id: string, staffId?: string) {
    const request = await this.prisma.supportRequest.findFirst({
      where: { id, ...(staffId ? supportWorkScope(staffId) : {}) },
      select: { ticketId: true, order: { select: {
        id: true, code: true, status: true, totalAmount: true, channel: true,
        orderItemsByOrder: { select: { ticketsByOrderItem: { select: { id: true, code: true, status: true } } } },
      } } },
    });
    if (!request) throw OperationsExceptions.supportNotFound();
    if (!request.order) return null;
    const { orderItemsByOrder, totalAmount, ...order } = request.order;
    const tickets = orderItemsByOrder.flatMap(({ ticketsByOrderItem: ticket }) =>
      ticket && (!request.ticketId || ticket.id === request.ticketId) ? [ticket] : []);
    return { ...order, totalAmount: totalAmount.toString(), tickets };
  }

  async ticketRecipient(id: string, ticketId: string, staffId: string) {
    const item = await this.prisma.supportRequest.findFirst({
      where: {
        id, status: { in: [SupportState.OPEN, SupportState.IN_PROGRESS, SupportState.ESCALATED] },
        AND: [supportWorkScope(staffId), {
          OR: [{ ticketId }, { ticketId: null, order: { orderItemsByOrder: { some: { ticketsByOrderItem: { id: ticketId } } } } }],
        }],
      },
      select: { customerId: true },
    });
    if (!item) throw OperationsExceptions.supportNotFound();
    return item.customerId;
  }

  create(data: CreateSupportDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      let orderId = data.orderId;
      if (data.ticketId) {
        const ticket = await tx.ticket.findFirst({
          where: { id: data.ticketId, orderItem: { orderId, order: { customerId: actorId } } },
          select: { orderItem: { select: { orderId: true } } },
        });
        if (!ticket) throw OperationsExceptions.supportLinkInvalid();
        orderId = ticket.orderItem.orderId;
      } else if (orderId && !(await tx.order.findUnique({ where: { id: orderId, customerId: actorId }, select: { id: true } }))) {
        throw OperationsExceptions.supportLinkInvalid();
      }
      const item = await tx.supportRequest.create({ data: {
        customerId: actorId, orderId, ticketId: data.ticketId, subject: data.subject, category: data.category,
        supportMessagesByRequest: { create: { senderId: actorId, body: data.body } },
      }, select: supportSelect });
      await this.audit.record(tx, { actorId, action: 'SUPPORT_CREATED', entityType: 'support-request', entityId: item.id });
      return item;
    });
  }

  addMessage(id: string, actorId: string, body: string) {
    return this.prisma.$transaction(async (tx) => {
      const item = await this.lock(tx, id, { OR: [{ customerId: actorId }, supportWorkScope(actorId)] });
      if (item.status === SupportState.CLOSED || item.status === SupportState.RESOLVED) throw OperationsExceptions.supportStateInvalid();
      const msg = await tx.supportMessage.create({
        data: { requestId: id, senderId: actorId, body }, select: supportMessageSelect,
      });
      await tx.supportRequest.update({ where: { id }, data: { updatedAt: new Date() }, select: { id: true } });
      const userId = item.customerId === actorId ? item.assignedTo : item.customerId;
      if (userId) await this.notifications.enqueue(tx, { userId, key: 'support:message:' + msg.id,
        title: 'Yêu cầu hỗ trợ', body: 'Bạn có phản hồi mới trong yêu cầu hỗ trợ.' });
      return msg;
    });
  }

  assign(id: string, userId: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const previous = await this.lock(tx, id, {});
      if (previous.status === SupportState.CLOSED || previous.status === SupportState.RESOLVED) {
        throw OperationsExceptions.supportStateInvalid();
      }
      const user = await tx.user.findUnique({
        where: { id: userId, status: 'ACTIVE', deletedAt: null,
          userRolesByUser: { some: { role: { code: { in: STAFF_DIRECTORY_ROLES } } } } },
        select: { id: true },
      });
      if (!user) throw OperationsExceptions.staffIneligible();
      if (previous.assignedTo === user.id) return previous;
      const item = await tx.supportRequest.update({ where: { id },
        data: { assignedTo: user.id, status: previous.status === SupportState.OPEN ? SupportState.IN_PROGRESS : previous.status },
        select: supportSelect });
      await this.audit.record(tx, { actorId, action: 'SUPPORT_ASSIGNED', entityType: 'support-request', entityId: id,
        details: { before: previous.assignedTo, after: user.id } });
      await this.notifications.enqueue(tx, { userId: user.id, key: 'support:assigned:' + id + ':' + item.updatedAt.toISOString(),
        title: 'Phân công hỗ trợ', body: 'Bạn được phân công xử lý một yêu cầu hỗ trợ.' });
      return item;
    });
  }

  transition(id: string, actorId: string, scope: Prisma.SupportRequestWhereInput, data: SupportStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const previous = await this.lock(tx, id, scope);
      if (previous.status === data.status) return previous;
      if (!transitions[previous.status as SupportState]?.includes(data.status)) throw OperationsExceptions.supportStateInvalid();
      if (data.status === SupportState.RESOLVED && !data.resolution?.trim()) throw OperationsExceptions.resolutionRequired();
      const item = await tx.supportRequest.update({ where: { id }, data: {
        status: data.status, resolution: data.status === SupportState.OPEN ? null : data.resolution,
      }, select: supportSelect });
      await this.audit.record(tx, { actorId, action: 'SUPPORT_STATUS_CHANGED', entityType: 'support-request', entityId: id,
        details: { before: previous.status, after: data.status } });
      await this.notifications.enqueue(tx, { userId: previous.customerId, key: 'support:state:' + id + ':' + item.updatedAt.toISOString(),
        title: 'Yêu cầu hỗ trợ', body: 'Trạng thái yêu cầu đã cập nhật: ' + data.status });
      return item;
    });
  }

  private async lock(tx: Prisma.TransactionClient, id: string, scope: Prisma.SupportRequestWhereInput) {
    await tx.$queryRaw`SELECT id FROM support_requests WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
    const item = await tx.supportRequest.findFirst({ where: { id, ...scope }, select: supportSelect });
    if (!item) throw OperationsExceptions.supportNotFound();
    return item;
  }
}
