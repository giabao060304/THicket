import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';
import { CreateVenueDto, normalizeVenueCode, UpdateVenueDto, venueCodePattern } from './venue.dto';

export class UpdateSubdivisionDto extends UpdateVenueDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  position?: string | null;

  @IsOptional()
  @IsUUID()
  gateId?: string | null;
}

export class CreateSubdivisionDto extends CreateVenueDto {
  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  position?: string | null;

  @IsOptional()
  @IsUUID()
  gateId?: string | null;
}
