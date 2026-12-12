import { IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { PaymentProvider, PaymentState } from '../../../../common/enums/booking.enums';

export class CashPaymentDto {
  @Matches(/^\d{1,12}$/)
  amount!: string;
}

export class ConfirmBankTransferDto {
  @Matches(/^\d{1,18}$/)
  amount!: string;

  @Matches(/^[A-Za-z0-9_.-]{4,100}$/)
  transactionReference!: string;

  @Matches(/^[A-Za-z0-9]{1,25}$/)
  content!: string;
}

export class ListPaymentsDto extends CursorPageDto {
  @IsOptional()
  @IsEnum(PaymentProvider)
  provider?: PaymentProvider;

  @IsOptional()
  @IsEnum(PaymentState)
  status?: PaymentState;

  @IsOptional()
  @IsUUID()
  orderId?: string;
}
