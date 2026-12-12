import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsOptional, IsUUID, Matches, ValidateIf } from 'class-validator';
import { SearchPageDto } from '../../../../common/dtos/request/search-page.dto';
import { CreateVenueCodeDto, normalizeVenueCode, UpdateVenueCodeDto, venueCodePattern } from '../../../../common/dtos/request/venue.dto';
import { SeatKind, SeatState } from '../../../../generated/prisma/client';

export class ListSeatRowsDto extends SearchPageDto {
  @IsOptional()
  @IsUUID()
  sectionId?: string;
}

export class CreateSeatRowDto extends CreateVenueCodeDto {
  @IsUUID()
  sectionId!: string;
}

export class UpdateSeatRowDto extends UpdateVenueCodeDto {}

export class ListSeatsDto extends SearchPageDto {
  @IsOptional()
  @IsUUID()
  rowId?: string;

  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @IsOptional()
  @IsEnum(SeatKind)
  kind?: SeatKind;

  @IsOptional()
  @IsEnum(SeatState)
  status?: SeatState;
}

class SeatOptionsDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SeatKind)
  kind?: SeatKind;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SeatState)
  status?: SeatState;
}

export class CreateSeatDto extends SeatOptionsDto {
  @IsUUID()
  rowId!: string;

  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  number!: string;
}

export class UpdateSeatDto extends SeatOptionsDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeVenueCode(value))
  @Matches(venueCodePattern)
  number?: string;
}

export class CreateSeatsBulkDto extends SeatOptionsDto {
  @IsUUID()
  rowId!: string;

  @Transform(({ value }) => Array.isArray(value) ? value.map(normalizeVenueCode) : value)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @Matches(venueCodePattern, { each: true })
  numbers!: string[];
}
