import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsNotEmpty, IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';
import { SeasonStatus } from '../../../../generated/prisma/client';

const dateOnly = /^(?!0000)\d{4}-\d{2}-\d{2}$/;

export class CreateSeasonDto {
  @IsUUID()
  competitionId!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @Matches(dateOnly)
  @IsDateString({ strict: true })
  startsOn!: string;

  @Matches(dateOnly)
  @IsDateString({ strict: true })
  endsOn!: string;
}

export class UpdateSeasonDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(dateOnly)
  @IsDateString({ strict: true })
  startsOn?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Matches(dateOnly)
  @IsDateString({ strict: true })
  endsOn?: string;
}

export class UpdateSeasonStatusDto {
  @IsEnum(SeasonStatus)
  status!: SeasonStatus;
}
