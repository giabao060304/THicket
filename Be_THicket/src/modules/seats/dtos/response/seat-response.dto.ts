import type { Seat, SeatRow } from '../../../../generated/prisma/client';

export class SeatResponseDto {
  static from({ id, rowId, number, active, kind, status, createdAt, updatedAt }: Seat) {
    return { id, rowId, number, active, kind, status, createdAt, updatedAt };
  }
}

export class SeatRowResponseDto {
  static from({ id, sectionId, code, createdAt, updatedAt }: SeatRow) {
    return { id, sectionId, code, createdAt, updatedAt };
  }
}
