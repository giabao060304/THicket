import type { Prisma } from '../../../../generated/prisma/client';

const locationSection = { select: {
  code: true, gate: { select: { code: true } }, stand: { select: { code: true, gate: { select: { code: true } } } },
} } as const;

export const ticketSelect = {
  id: true, code: true, status: true, usedAt: true, createdAt: true,
  orderItem: { select: {
    unitPrice: true, discount: true, matchSection: { select: { section: locationSection } },
    order: { select: { id: true, code: true, match: { select: {
      id: true, kickoffAt: true, stadium: { select: { name: true } },
      homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } },
    } } } },
  } },
  matchSeat: { select: {
    seat: { select: { number: true, row: { select: { code: true, section: locationSection } } } },
  } },
} satisfies Prisma.TicketSelect;

export class TicketResponseDto {
  static from(ticket: Prisma.TicketGetPayload<{ select: typeof ticketSelect }>) {
    const { match, id, code } = ticket.orderItem.order;
    const seat = ticket.matchSeat?.seat;
    const section = ticket.orderItem.matchSection?.section ?? seat?.row.section;
    return {
      id: ticket.id, code: ticket.code, status: ticket.status, usedAt: ticket.usedAt, issuedAt: ticket.createdAt,
      order: { id, code },
      paidAmount: (ticket.orderItem.unitPrice - ticket.orderItem.discount).toString(),
      match: { id: match.id, kickoffAt: match.kickoffAt, stadium: match.stadium.name, home: match.homeTeam.name, away: match.awayTeam.name },
      location: { stand: section?.stand.code ?? '', section: section?.code ?? '', row: seat?.row.code ?? null,
        seat: seat?.number ?? null, gate: section?.gate?.code ?? section?.stand.gate?.code ?? null },
    };
  }
}
