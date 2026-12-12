import { Injectable } from '@nestjs/common';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { lockStadium, validateVenueCapacity, validateVenueGate } from '../../../common/utils/venue-layout';
import { PrismaService } from '../../../database/prisma.service';
import type { CreateSectionDto, ListSectionsDto, UpdateSectionDto } from '../dtos/request/section.dto';

@Injectable()
export class SectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, active, standId, stadiumId, audience, priority }: ListSectionsDto) {
    const term = escapeSearch(search);
    return this.prisma.section.findMany({
      where: {
        active, standId, stand: stadiumId ? { stadiumId } : undefined, audience, priority, id: cursor ? { gt: cursor } : undefined,
        OR: term ? [
          { code: { contains: term, mode: 'insensitive' } },
          { name: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.section.findUnique({ where: { id } });
  }

  create(data: CreateSectionDto) {
    return this.prisma.$transaction(async (tx) => {
      const location = await tx.stand.findUnique({
        where: { id: data.standId }, select: { stadiumId: true },
      });
      if (!location) throw VenueLayoutExceptions.standNotFound();
      const stadium = await lockStadium(tx, location.stadiumId);
      const stand = await tx.stand.findUnique({ where: { id: data.standId }, select: { active: true } });
      if (!stadium.active || !stand?.active) throw VenueLayoutExceptions.inactiveParent();
      await validateVenueGate(tx, stadium.id, data.gateId);
      const entity = await tx.section.create({ data });
      await validateVenueCapacity(tx, stadium.id);
      return entity;
    });
  }

  update(id: string, data: UpdateSectionDto) {
    return this.prisma.$transaction(async (tx) => {
      const location = await tx.section.findUnique({
        where: { id }, select: { standId: true, stand: { select: { stadiumId: true } } },
      });
      if (!location) throw VenueLayoutExceptions.sectionNotFound();
      const stadium = await lockStadium(tx, location.stand.stadiumId);
      if (data.active === true) {
        const stand = await tx.stand.findUnique({ where: { id: location.standId }, select: { active: true } });
        if (!stadium.active || !stand?.active) throw VenueLayoutExceptions.inactiveParent();
      }
      await validateVenueGate(tx, stadium.id, data.gateId);
      if (data.capacity !== undefined && await tx.matchSection.findFirst({
        where: { sectionId: id, capacity: { gt: data.capacity ?? 0 },
          match: { status: { in: ['PUBLISHED', 'IN_PROGRESS'] }, kickoffAt: { gt: new Date() } } },
        select: { id: true },
      })) throw VenueLayoutExceptions.allocatedCapacity();
      const entity = await tx.section.update({ where: { id }, data });
      if (data.capacity !== undefined) await validateVenueCapacity(tx, stadium.id);
      return entity;
    });
  }

  listChildren(id: string, limit: number, cursor?: string) {
    return this.prisma.seatRow.findMany({
      where: { sectionId: id, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  listSeats(id: string, limit: number, cursor?: string) {
    return this.prisma.seat.findMany({
      where: { row: { sectionId: id }, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }
}
