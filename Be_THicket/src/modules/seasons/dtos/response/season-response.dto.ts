import { toSeasonSummary } from '../../../../common/dtos/response/season-summary-response.dto';
import type { Season } from '../../../../generated/prisma/client';

export class SeasonResponseDto {
  static from(season: Season) {
    return { ...toSeasonSummary(season), createdAt: season.createdAt, updatedAt: season.updatedAt };
  }
}
