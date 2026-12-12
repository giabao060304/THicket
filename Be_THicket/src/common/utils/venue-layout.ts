import type { Prisma } from '../../generated/prisma/client';
import { VenueLayoutExceptions } from '../exceptions/venue-layout.exceptions';

export async function lockStadium(tx: Prisma.TransactionClient, id: string) {
  const [stadium] = await tx.$queryRaw<{ id: string; active: boolean }[]>`
    SELECT id, active FROM stadiums WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!stadium) throw VenueLayoutExceptions.stadiumNotFound();
  return stadium;
}

export async function validateVenueGate(
  tx: Prisma.TransactionClient, stadiumId: string, gateId?: string | null,
): Promise<void> {
  if (!gateId) return;
  const gate = await tx.gate.findUnique({
    where: { id: gateId, stadiumId, active: true }, select: { id: true },
  });
  if (!gate) throw VenueLayoutExceptions.invalidGate();
}

export async function validateVenueCapacity(tx: Prisma.TransactionClient, stadiumId: string): Promise<void> {
  const [result] = await tx.$queryRaw<{ sectionExceeded: boolean; standExceeded: boolean; stadiumExceeded: boolean }[]>`
    WITH venue_stands AS (
      SELECT id, capacity FROM stands WHERE stadium_id = ${stadiumId}::uuid
    ), sections_with_seats AS (
      SELECT section.id, section.stand_id, section.capacity, COUNT(seat.id) AS seats
      FROM venue_stands AS stand
      JOIN sections AS section ON section.stand_id = stand.id
      LEFT JOIN seat_rows AS seat_row ON seat_row.section_id = section.id
      LEFT JOIN seats AS seat ON seat.row_id = seat_row.id
      GROUP BY section.id
    ), stands_with_allocation AS (
      SELECT stand.id, stand.capacity,
        COALESCE(SUM(GREATEST(section.capacity, section.seats)), 0) AS allocated
      FROM venue_stands AS stand
      LEFT JOIN sections_with_seats AS section ON section.stand_id = stand.id
      GROUP BY stand.id, stand.capacity
    )
    SELECT
      EXISTS (SELECT 1 FROM sections_with_seats WHERE seats > capacity) AS "sectionExceeded",
      EXISTS (SELECT 1 FROM stands_with_allocation WHERE allocated > capacity) AS "standExceeded",
      EXISTS (
        SELECT 1 FROM stadiums AS stadium
        WHERE stadium.id = ${stadiumId}::uuid AND stadium.capacity <
          (SELECT COALESCE(SUM(GREATEST(capacity, allocated)), 0) FROM stands_with_allocation)
      ) AS "stadiumExceeded"
  `;
  if (result.sectionExceeded) throw VenueLayoutExceptions.sectionCapacityExceeded();
  if (result.standExceeded) throw VenueLayoutExceptions.standCapacityExceeded();
  if (result.stadiumExceeded) throw VenueLayoutExceptions.stadiumCapacityExceeded();
}
