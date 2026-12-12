import { IsDateString, IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';
import { OrderChannel, PaymentProvider } from '../../../../common/enums/booking.enums';
import { ReportPeriod } from '../../../../common/enums/operations.enums';

export class SalesReportDto {
  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d\d:\d\d)$/)
  from!: string;

  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d\d:\d\d)$/)
  to!: string;

  @IsOptional()
  @IsUUID()
  matchId?: string;

  @IsOptional()
  @IsEnum(OrderChannel)
  channel?: OrderChannel;

  @IsOptional()
  @IsEnum(PaymentProvider)
  provider?: PaymentProvider;

  @IsOptional()
  @IsEnum(ReportPeriod)
  period: ReportPeriod = ReportPeriod.DAY;
}
