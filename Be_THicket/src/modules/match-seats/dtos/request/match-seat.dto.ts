import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';

export class MatchSeatPageDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  availableOnly?: boolean;
}

export class GenerateMatchSeatsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((id: unknown) => typeof id === 'string' ? id.toLowerCase() : id)
  @IsUUID(undefined, { each: true })
  sectionIds!: string[];
}

export class MatchPriceDto {
  @IsUUID()
  sectionId!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^[A-Z0-9_-]{2,32}$/)
  ticketTypeCode!: string;
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  ticketTypeName!: string;
  @Matches(/^\d{1,10}$/)
  price!: string;
}

export class LockMatchSeatDto {
  @IsBoolean()
  locked!: boolean;
}
