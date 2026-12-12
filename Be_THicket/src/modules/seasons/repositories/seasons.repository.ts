import { Injectable } from '@nestjs/common';
import { matchSummarySelect } from '../../../common/dtos/response/match-summary-response.dto';
import { CompetitionExceptions } from '../../../common/exceptions/competitions.exceptions';
import { SeasonExceptions } from '../../../common/exceptions/seasons.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { PrismaService } from '../../../database/prisma.service';
import { SeasonStatus, type Prisma } from '../../../generated/prisma/client';
import type { ListSeasonsDto } from '../dtos/request/list-seasons.dto';
import type { CreateSeasonDto, UpdateSeasonDto } from '../dtos/request/season.dto';

const dayMs = 86_400_000;
const vietnamOffsetMs = 7 * 60 * 60 * 1000;

@Injectable()
export class SeasonsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, status, competitionId }: ListSeasonsDto) {
    const term = escapeSearch(search);
    return this.prisma.season.findMany({
      where: {
        competitionId, status, id: cursor ? { gt: cursor } : undefined,
        name: term ? { contains: term, mode: 'insensitive' } : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.season.findUnique({ where: { id } });
  }

  listMatches(seasonId: string, limit: number, cursor?: string) {
    return this.prisma.match.findMany({
      where: { seasonId, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: matchSummarySelect,
    });
  }

  create({ competitionId, name, startsOn, endsOn }: CreateSeasonDto) {
    const start = this.asDate(startsOn);
    const end = this.asDate(endsOn);
    if (start > end) throw SeasonExceptions.invalidDates();

    return this.prisma.$transaction(async (tx) => {
      await this.ensureCompetitionActive(tx, competitionId);
      return tx.season.create({ data: { competitionId, name, startsOn: start, endsOn: end } });
    });
  }

  update(id: string, data: UpdateSeasonDto) {
    return this.prisma.$transaction(async (tx) => {
      const season = await this.lockSeason(tx, id);
      if (season.status === SeasonStatus.ENDED) throw SeasonExceptions.endedSeason();
      const startsOn = data.startsOn ? this.asDate(data.startsOn) : season.startsOn;
      const endsOn = data.endsOn ? this.asDate(data.endsOn) : season.endsOn;
      if (data.startsOn !== undefined || data.endsOn !== undefined) {
        await this.ensureDatesCoverMatches(tx, id, startsOn, endsOn);
      }
      return tx.season.update({ where: { id }, data: { name: data.name, startsOn, endsOn } });
    });
  }

  changeStatus(id: string, status: SeasonStatus) {
    return this.prisma.$transaction(async (tx) => {
      const season = await this.lockSeason(tx, id);
      if (season.status === status) return season;
      if (season.status === SeasonStatus.DRAFT && status === SeasonStatus.ACTIVE) {
        await this.ensureCompetitionActive(tx, season.competitionId);
        await this.ensureDatesCoverMatches(tx, id, season.startsOn, season.endsOn);
      } else if (season.status !== SeasonStatus.ACTIVE || status !== SeasonStatus.ENDED) {
        throw SeasonExceptions.invalidTransition();
      }
      return tx.season.update({ where: { id }, data: { status } });
    });
  }

  private asDate(value: string): Date {
    return new Date(value + 'T00:00:00.000Z');
  }

  private async lockSeason(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM seasons WHERE id = ${id}::uuid FOR UPDATE`;
    const season = await tx.season.findUnique({ where: { id } });
    if (!season) throw SeasonExceptions.notFound();
    return season;
  }

  private async ensureCompetitionActive(tx: Prisma.TransactionClient, id: string) {
    const [competition] = await tx.$queryRaw<{ active: boolean }[]>`
      SELECT active FROM competitions WHERE id = ${id}::uuid FOR SHARE
    `;
    if (!competition) throw CompetitionExceptions.notFound();
    if (!competition.active) throw CompetitionExceptions.inactive();
  }

  private async ensureDatesCoverMatches(
    tx: Prisma.TransactionClient, seasonId: string, startsOn: Date | null, endsOn: Date | null,
  ) {
    if (!startsOn || !endsOn || startsOn > endsOn) throw SeasonExceptions.invalidDates();
    const start = new Date(startsOn.getTime() - vietnamOffsetMs);
    const afterEnd = new Date(endsOn.getTime() + dayMs - vietnamOffsetMs);
    const outside = await tx.match.findFirst({
      where: { seasonId, OR: [{ kickoffAt: { lt: start } }, { kickoffAt: { gte: afterEnd } }] },
      select: { id: true },
    });
    if (outside) throw SeasonExceptions.datesExcludeMatches();
  }
}
