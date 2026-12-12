import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { escapeSearch } from '../../../common/utils/escape-search';
import type { CreateTeamDto, UpdateTeamDto } from '../dtos/request/team.dto';
import { createImages, replaceImages, type ImageChange } from '../../media/image-assets';

@Injectable()
export class TeamsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, active }: ActiveCatalogPageDto) {
    const term = escapeSearch(search);
    return this.prisma.team.findMany({
      where: {
        active,
        id: cursor ? { gt: cursor } : undefined,
        OR: term ? [
          { name: { contains: term, mode: 'insensitive' } },
          { code: { contains: term, mode: 'insensitive' } },
          { shortName: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.team.findUnique({ where: { id } });
  }

  create(data: Omit<CreateTeamDto, 'logoImage'>, logo: ImageChange) {
    return this.prisma.team.create({
      data: { ...data, logoUrl: logo.url, ...createImages(logo) },
    });
  }

  update(id: string, data: Omit<UpdateTeamDto, 'logoImage'>, logo: ImageChange) {
    if (logo.url === undefined) return this.prisma.team.update({ where: { id }, data });
    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.update({ where: { id }, data: { ...data, logoUrl: logo.url } });
      await replaceImages(tx, { teamId: id }, logo);
      return team;
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.team.delete({ where: { id }, select: { id: true } });
  }
}
