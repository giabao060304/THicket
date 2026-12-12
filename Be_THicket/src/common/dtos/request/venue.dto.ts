import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export const venueCodePattern = /^[A-Z0-9][A-Z0-9_.-]{0,31}$/;

export function normalizeVenueCode(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

class VenueStateDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}

export class UpdateVenueDto extends VenueStateDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(200_000)
  capacity?: number;

}

export class CreateVenueDto extends VenueStateDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsInt()
  @Min(1)
  @Max(200_000)
  capacity!: number;
}

export class UpdateVenueCodeDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  code?: string;
}

export class CreateVenueCodeDto {
  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  code!: string;
}
