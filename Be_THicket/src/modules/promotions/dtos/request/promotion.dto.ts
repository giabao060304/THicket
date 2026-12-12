import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';
import { DiscountType } from '../../../../common/enums/booking.enums';

export class PromotionDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^[A-Z0-9_-]{3,32}$/)
  code!: string;

  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @Matches(/^[1-9]\d{0,11}$/)
  value!: string;

  @IsDateString({ strict: true })
  startsAt!: string;

  @IsDateString({ strict: true })
  endsAt!: string;

  @IsOptional()
  @IsUUID()
  matchId?: string | null;

  @IsOptional()
  @IsUUID()
  sectionId?: string | null;

  @IsOptional()
  @IsUUID()
  ticketTypeId?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxUses?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxUsesPerUser?: number | null;

  @IsOptional()
  @Matches(/^\d{1,12}$/)
  minAmount?: string | null;

  @IsOptional()
  @Matches(/^[1-9]\d{0,11}$/)
  maxDiscount?: string | null;
}

export class PromotionActiveDto {
  @IsBoolean()
  active!: boolean;
}
