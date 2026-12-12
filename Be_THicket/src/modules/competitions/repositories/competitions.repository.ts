import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { escapeSearch } from '../../../common/utils/escape-search';
import { matchSummarySelect } from '../../../common/dtos/response/match-summary-response.dto';
import { seasonSummarySelect } from '../../../common/dtos/response/season-summary-response.dto';
import type { CreateCompetitionDto, UpdateCompetitionDto } from '../dtos/request/competition.dto';
import { createImages, replaceImages, type ImageChange } from '../../media/image-assets';

@Injectable()
export class CompetitionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, active }: ActiveCatalogPageDto) {
    const term = escapeSearch(search);
    return this.prisma.competition.findMany({
      where: {
        active,
        id: cursor ? { gt: cursor } : undefined,
        OR: term ? [
          { name: { contains: term, mode: 'insensitive' } },
          { code: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.competition.findUnique({ where: { id } });
  }

  create(data: Omit<CreateCompetitionDto, 'logoImage'>, logo: ImageChange) {
    return this.prisma.competition.create({ data: { ...data, logoUrl: logo.url, ...createImages(logo) } });
  }

  update(id: string, data: Omit<UpdateCompetitionDto, 'logoImage'>, logo: ImageChange) {
    if (logo.url === undefined) return this.prisma.competition.update({ where: { id }, data });
    return this.prisma.$transaction(async (tx) => {
      const competition = await tx.competition.update({ where: { id }, data: { ...data, logoUrl: logo.url } });
      await replaceImages(tx, { competitionId: id }, logo);
      return competition;
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.competition.delete({ where: { id }, select: { id: true } });
  }

  listSeasons(competitionId: string, limit: number, cursor?: string) {
    return this.prisma.season.findMany({
      where: { competitionId, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: seasonSummarySelect,
    });
  }

  listMatches(competitionId: string, limit: number, cursor?: string) {
    return this.prisma.match.findMany({
      where: { season: { competitionId }, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1, select: matchSummarySelect,
    });
  }
}
