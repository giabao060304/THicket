import type { Prisma } from '../../../../generated/prisma/client';

export const stadiumLayoutSelect = (matchId?: string) => ({
  id: true, name: true, address: true, layoutUrl: true, capacity: true,
  standsByStadium: {
    where: { active: true },
    orderBy: { code: 'asc' as const },
    select: {
      id: true, code: true, name: true, position: true, capacity: true, kind: true,
      gate: { select: { active: true } },
      sectionsByStand: {
        where: { active: true },
        orderBy: { code: 'asc' as const },
        select: {
          id: true, code: true, name: true, capacity: true, audience: true, gate: { select: { active: true } },
          matchTicketPricesBySection: {
            where: matchId ? { matchId } : { id: { in: [] } },
            orderBy: { price: 'asc' as const },
            select: { price: true, ticketType: { select: { id: true, code: true, name: true } } },
          },
        },
      },
    },
  },
}) satisfies Prisma.StadiumSelect;

export class StadiumLayoutResponseDto {
  static from(
    { standsByStadium, ...stadium }: Prisma.StadiumGetPayload<{ select: ReturnType<typeof stadiumLayoutSelect> }>,
    counts: { sectionId: string; available: number }[],
  ) {
    const available = new Map(counts.map((entry) => [entry.sectionId, entry.available]));
    return {
      ...stadium,
      stands: standsByStadium.map(({ sectionsByStand, gate: standGate, kind, ...stand }) => ({
        ...stand,
        sections: sectionsByStand.map(({ matchTicketPricesBySection, gate, audience, ...section }) => {
          const homeAudience = kind !== 'AWAY' && audience !== 'AWAY';
          return {
            ...section, homeAudience,
            available: homeAudience && (gate ?? standGate)?.active ? available.get(section.id) ?? 0 : 0,
            prices: homeAudience ? matchTicketPricesBySection.map(({ price, ticketType }) => ({ price: price.toString(), ticketType })) : [],
          };
        }),
      })),
    };
  }
}

export const publicSeatSelect = {
  id: true, status: true, holdExpiresAt: true,
  seat: { select: { number: true, kind: true, active: true, row: { select: { code: true,
    section: { select: { id: true, code: true, name: true, active: true,
      stand: { select: { code: true, active: true } } } } } } } },
} satisfies Prisma.MatchSeatSelect;

export class MatchSeatResponseDto {
  static from(item: Prisma.MatchSeatGetPayload<{ select: typeof publicSeatSelect }>) {
    const { seat, status, holdExpiresAt } = item;
    const section = seat.row.section;
    const active = seat.active && section.active && section.stand.active;
    return {
      id: item.id, number: seat.number, kind: seat.kind, row: seat.row.code, sectionId: section.id,
      section: section.name ?? section.code, stand: section.stand.code,
      status: active ? status === 'HELD' && holdExpiresAt && holdExpiresAt <= new Date() ? 'AVAILABLE' : status : 'LOCKED',
    };
  }
}
