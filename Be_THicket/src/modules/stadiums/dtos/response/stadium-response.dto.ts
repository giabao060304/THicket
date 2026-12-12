import type { Gate, Stadium } from '../../../../generated/prisma/client';

export class StadiumResponseDto {
  static from({ id, name, address, description, imageUrl, layoutUrl, capacity, active, createdAt, updatedAt }: Stadium) {
    return { id, name, address, description, imageUrl, layoutUrl, capacity, active, createdAt, updatedAt };
  }
}

export class GateResponseDto {
  static from({ id, stadiumId, code, name, active, createdAt, updatedAt }: Gate) {
    return { id, stadiumId, code, name, active, createdAt, updatedAt };
  }
}
