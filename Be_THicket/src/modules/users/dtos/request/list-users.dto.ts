import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { USER_STATUSES, type UserStatus } from '../../../../common/types/user-status.type';

export class ListUsersDto extends CursorPageDto {
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/)
  role?: string;

  @IsOptional()
  @IsIn(USER_STATUSES)
  status?: UserStatus;
}
