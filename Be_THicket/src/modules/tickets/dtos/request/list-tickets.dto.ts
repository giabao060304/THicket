import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { OrderChannel } from '../../../../common/enums/booking.enums';

export class ListTicketsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @IsEnum(OrderChannel)
  channel?: OrderChannel;
}
