import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SearchPageDto } from '../../../../common/dtos/request/search-page.dto';
import { SeasonStatus } from '../../../../generated/prisma/client';

export class ListSeasonsDto extends SearchPageDto {
  @IsOptional()
  @IsUUID()
  competitionId?: string;

  @IsOptional()
  @IsEnum(SeasonStatus)
  status?: SeasonStatus;
}
