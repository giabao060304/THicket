import type { Setting } from '../../../../generated/prisma/client';

export class SettingResponseDto {
  static from({ id, key, value, updatedBy, createdAt, updatedAt }: Setting) {
    return { id, key, value, updatedBy, createdAt, updatedAt };
  }
}
