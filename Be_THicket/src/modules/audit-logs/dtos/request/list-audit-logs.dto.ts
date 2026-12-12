import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';

export class ListAuditLogsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsUUID()
  entityId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  entityType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;
}
