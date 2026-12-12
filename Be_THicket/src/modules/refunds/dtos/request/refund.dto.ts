import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { RefundAction, RefundState } from '../../../../common/enums/operations.enums';

export class RequestRefundDto {
  @IsUUID()
  orderId!: string;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((id: unknown) => typeof id === 'string' ? id.toLowerCase() : id)
  @IsUUID(undefined, { each: true })
  ticketIds?: string[];
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class ChangeRefundDto {
  @IsEnum(RefundAction)
  action!: RefundAction;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
  @IsOptional()
  @Matches(/^[A-Za-z0-9_-]{3,100}$/)
  providerReference?: string;
  @IsOptional()
  @Matches(/^\d{1,18}$/)
  amount?: string;
}

export class ListRefundsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  orderId?: string;
  @IsOptional()
  @IsEnum(RefundState)
  status?: RefundState;
}
