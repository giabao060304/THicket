import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { SupportCategory, SupportState } from '../../../../common/enums/operations.enums';

export class SupportMessageDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  body!: string;
}

export class CreateSupportDto extends SupportMessageDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  subject!: string;

  @IsEnum(SupportCategory)
  category!: SupportCategory;

  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @IsUUID()
  ticketId?: string;
}

export class AssignSupportDto {
  @IsUUID()
  userId!: string;
}

export class SupportStatusDto {
  @IsEnum(SupportState)
  status!: SupportState;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolution?: string;
}

export class ListSupportDto extends CursorPageDto {
  @IsOptional()
  @IsEnum(SupportState)
  status?: SupportState;

  @IsOptional()
  @IsEnum(SupportCategory)
  category?: SupportCategory;
}
