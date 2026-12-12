import type { Prisma } from '../../generated/prisma/client';
import { HoldState, MatchSeatState, TicketState } from '../enums/booking.enums';

export function homeSections(stadiumId: string): Prisma.SectionWhereInput {
  return {
    active: true, audience: { not: 'AWAY' },
    stand: { stadiumId, active: true, kind: { not: 'AWAY' } },
  };
}

export async function zoneAvailability(db: Prisma.TransactionClient, matchId: string, now = new Date(), ignoredHoldId?: string) {
  return db.$queryRaw<{ id: string; sectionId: string; capacity: number; available: number }[]>`
    WITH held AS (
      SELECT i.match_section_id, COUNT(*) AS quantity
      FROM seat_hold_items i JOIN seat_holds h ON h.id = i.hold_id
      WHERE h.match_id = ${matchId}::uuid AND h.status = ${HoldState.ACTIVE} AND h.expires_at > ${now}
        AND i.released_at IS NULL AND i.match_section_id IS NOT NULL
        AND (${ignoredHoldId ?? null}::uuid IS NULL OR h.id <> ${ignoredHoldId ?? null}::uuid)
      GROUP BY i.match_section_id
    ), sold AS (
      SELECT i.match_section_id, COUNT(*) AS quantity
      FROM tickets t JOIN order_items i ON i.id = t.order_item_id
        JOIN match_sections area ON area.id = i.match_section_id
      WHERE area.match_id = ${matchId}::uuid AND t.status <> ${TicketState.REFUNDED}
      GROUP BY i.match_section_id
    ), legacy AS (
      SELECT sr.section_id, COUNT(*) AS quantity
      FROM match_seats ms JOIN seats s ON s.id = ms.seat_id JOIN seat_rows sr ON sr.id = s.row_id
      WHERE ms.match_id = ${matchId}::uuid AND (ms.status = ${MatchSeatState.SOLD}
        OR (ms.status = ${MatchSeatState.HELD} AND ms.hold_expires_at > ${now}))
      GROUP BY sr.section_id
    )
    SELECT area.id, area.section_id AS "sectionId", area.capacity,
      GREATEST(0, LEAST(area.capacity, COALESCE(section.capacity, 0)) -
        COALESCE(held.quantity, 0) - COALESCE(sold.quantity, 0) - COALESCE(legacy.quantity, 0))::int AS available
    FROM match_sections area JOIN sections section ON section.id = area.section_id
      LEFT JOIN held ON held.match_section_id = area.id LEFT JOIN sold ON sold.match_section_id = area.id
      LEFT JOIN legacy ON legacy.section_id = area.section_id
    WHERE area.match_id = ${matchId}::uuid
  `;
}
