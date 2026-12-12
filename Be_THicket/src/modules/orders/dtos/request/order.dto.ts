import { Transform, Type } from 'class-transformer';
import { IsEmail, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, ValidateNested } from 'class-validator';
import { SearchPageDto } from '../../../../common/dtos/request/search-page.dto';
import { OrderChannel, OrderState } from '../../../../common/enums/booking.enums';

class InvoiceDetailsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  legalName!: string;

  @Matches(/^\d{10}(?:-\d{3})?$/)
  taxCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class CreateOrderDto {
  @IsUUID()
  holdId!: string;

  @IsOptional()
  @IsUUID()
  ticketTypeId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  cartVersion?: number;

  @IsOptional()
  @Matches(/^\d{1,16}$/)
  expectedTotal?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^[A-Z0-9_-]{3,32}$/)
  promotionCode?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  customerEmail?: string;

  @IsOptional()
  @Matches(/^\+?[0-9 ()-]{5,25}$/)
  customerPhone?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(120)
  customerName?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InvoiceDetailsDto)
  invoiceDetails?: InvoiceDetailsDto;
}

export class ListOrdersDto extends SearchPageDto {
  @IsOptional()
  @IsEnum(OrderChannel)
  channel?: OrderChannel;

  @IsOptional()
  @IsEnum(OrderState)
  status?: OrderState;

  @IsOptional()
  @IsUUID()
  matchId?: string;
}
