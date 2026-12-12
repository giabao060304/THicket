import { createHash, createHmac, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TicketState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { ticketSelect } from '../dtos/response/ticket-response.dto';

@Injectable()
export class TicketsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(order: Prisma.OrderWhereInput, limit: number, cursor?: string) {
    return this.prisma.ticket.findMany({
      where: { orderItem: { order }, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: ticketSelect,
    });
  }

  get(id: string, order: Prisma.OrderWhereInput) {
    return this.prisma.ticket.findFirst({
      where: { id, orderItem: { order } },
      select: { ...ticketSelect, qrTokenHash: true,
        orderItem: { select: { ...ticketSelect.orderItem.select,
          order: { select: { ...ticketSelect.orderItem.select.order.select, customerEmail: true } },
        } },
      },
    });
  }

  getSigningKey(): string {
    const key = process.env.TICKET_QR_SECRET;
    if (!key || Buffer.byteLength(key, 'utf8') < 32) throw BookingExceptions.ticketConfigMissing();
    return key;
  }

  qrPayload(code: string, expectedHash?: string) {
    const proof = createHmac('sha256', this.getSigningKey()).update('thicket-ticket-v1:' + code).digest('base64url');
    const hash = createHash('sha256').update(proof).digest('hex');
    if (expectedHash && hash !== expectedHash) throw BookingExceptions.ticketConfigMissing();
    return { value: 'THICKET:' + code + '.' + proof, hash };
  }

  async issue(tx: Prisma.TransactionClient, lines: { id: string; matchSeatId: string | null }[]) {
    await tx.ticket.createMany({
      data: lines.map((line) => {
        const code = randomBytes(12).toString('hex').toUpperCase();
        return { orderItemId: line.id, matchSeatId: line.matchSeatId, code,
          qrTokenHash: this.qrPayload(code).hash, status: TicketState.ISSUED };
      }),
    });
  }
}
