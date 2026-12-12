import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';

export class CreateCheckInDto {
  @IsUUID()
  matchId!: string;
  @IsUUID()
  gateId!: string;
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  credential!: string;
}

export class ListCheckInsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  matchId?: string;
  @IsOptional()
  @IsUUID()
  gateId?: string;
}

export class CheckInStatsDto {
  @IsUUID()
  matchId!: string;
}
