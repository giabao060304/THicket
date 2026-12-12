import { Injectable } from '@nestjs/common';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { lockStadium, validateVenueCapacity, validateVenueGate } from '../../../common/utils/venue-layout';
import { PrismaService } from '../../../database/prisma.service';
import type { CreateStandDto, ListStandsDto, UpdateStandDto } from '../dtos/request/stand.dto';

@Injectable()
export class StandsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, active, stadiumId, kind }: ListStandsDto) {
    const term = escapeSearch(search);
    return this.prisma.stand.findMany({
      where: {
        active, stadiumId, kind, id: cursor ? { gt: cursor } : undefined,
        OR: term ? [
          { code: { contains: term, mode: 'insensitive' } },
          { name: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.stand.findUnique({ where: { id } });
  }

  create(data: CreateStandDto) {
    return this.prisma.$transaction(async (tx) => {
      const stadium = await lockStadium(tx, data.stadiumId);
      if (!stadium.active) throw VenueLayoutExceptions.inactiveParent();
      await validateVenueGate(tx, stadium.id, data.gateId);
      const entity = await tx.stand.create({ data });
      await validateVenueCapacity(tx, stadium.id);
      return entity;
    });
  }

  update(id: string, data: UpdateStandDto) {
    return this.prisma.$transaction(async (tx) => {
      const location = await tx.stand.findUnique({
        where: { id }, select: { stadiumId: true },
      });
      if (!location) throw VenueLayoutExceptions.standNotFound();
      const stadium = await lockStadium(tx, location.stadiumId);
      if (data.active === true && !stadium.active) {
        throw VenueLayoutExceptions.inactiveParent();
      }
      await validateVenueGate(tx, stadium.id, data.gateId);
      const entity = await tx.stand.update({ where: { id }, data });
      if (data.capacity !== undefined) await validateVenueCapacity(tx, stadium.id);
      return entity;
    });
  }

  listChildren(id: string, limit: number, cursor?: string) {
    return this.prisma.section.findMany({
      where: { standId: id, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }
}
