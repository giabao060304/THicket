import { IsDateString, IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { MatchSaleState, MatchState } from '../../../../common/enums/booking.enums';

const zonedTime = /T.*(?:Z|[+-]\d\d:\d\d)$/;

export class RescheduleMatchDto {
  @IsDateString({ strict: true })
  @Matches(zonedTime)
  kickoffAt!: string;
  @IsDateString({ strict: true })
  @Matches(zonedTime)
  saleStartAt!: string;
  @IsDateString({ strict: true })
  @Matches(zonedTime)
  saleEndAt!: string;
}

export class FixtureDto extends RescheduleMatchDto {
  @IsUUID()
  seasonId!: string;
  @IsOptional()
  @IsUUID()
  stadiumId?: string;
  @IsOptional()
  @IsUUID()
  homeTeamId?: string;
  @IsUUID()
  awayTeamId!: string;
}

export class ListMatchesDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  seasonId?: string;
}

export class MatchStatusDto {
  @IsEnum(MatchState)
  status!: MatchState;
}

export class MatchSaleDto {
  @IsEnum(MatchSaleState)
  saleStatus!: MatchSaleState;
}
