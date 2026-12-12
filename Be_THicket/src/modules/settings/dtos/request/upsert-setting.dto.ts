import { IsDefined, ValidateIf } from 'class-validator';
import type { Prisma } from '../../../../generated/prisma/client';

export class UpsertSettingDto {
  @ValidateIf((dto: UpsertSettingDto) => dto.value !== null)
  @IsDefined()
  value!: Prisma.JsonValue;
}
