import { Injectable } from '@nestjs/common';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { lockStadium, validateVenueCapacity } from '../../../common/utils/venue-layout';
import { PrismaService } from '../../../database/prisma.service';
import type { CreateGateDto, UpdateGateDto } from '../dtos/request/gate.dto';
import type { CreateStadiumDto, UpdateStadiumDto } from '../dtos/request/stadium.dto';
import { createImages, replaceImages, type ImageChange } from '../../media/image-assets';

@Injectable()
export class StadiumsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, search, active }: ActiveCatalogPageDto) {
    const term = escapeSearch(search);
    return this.prisma.stadium.findMany({
      where: {
        active, id: cursor ? { gt: cursor } : undefined,
        OR: term ? [
          { name: { contains: term, mode: 'insensitive' } },
          { address: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.stadium.findUnique({ where: { id } });
  }

  create(data: Omit<CreateStadiumDto, 'stadiumImage' | 'layoutImage'>, photo: ImageChange, map: ImageChange) {
    return this.prisma.stadium.create({
      data: { ...data, imageUrl: photo.url, layoutUrl: map.url, ...createImages(photo, map) },
    });
  }

  update(id: string, data: Omit<UpdateStadiumDto, 'stadiumImage' | 'layoutImage'>, photo: ImageChange, map: ImageChange) {
    return this.prisma.$transaction(async (tx) => {
      await lockStadium(tx, id);
      const stadium = await tx.stadium.update({ where: { id }, data: { ...data, imageUrl: photo.url, layoutUrl: map.url } });
      if (data.capacity !== undefined) await validateVenueCapacity(tx, id);
      await replaceImages(tx, { stadiumId: id }, photo, map);
      return stadium;
    });
  }

  listGates(stadiumId: string, { limit, cursor, active, search }: ActiveCatalogPageDto) {
    const term = escapeSearch(search);
    return this.prisma.gate.findMany({
      where: {
        stadiumId, active, id: cursor ? { gt: cursor } : undefined,
        OR: term ? [{ code: { contains: term, mode: 'insensitive' } }, { name: { contains: term, mode: 'insensitive' } }] : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  createGate(stadiumId: string, data: CreateGateDto) {
    return this.prisma.$transaction(async (tx) => {
      if (!(await lockStadium(tx, stadiumId)).active) throw VenueLayoutExceptions.inactiveParent();
      return tx.gate.create({ data: { stadiumId, ...data } });
    });
  }

  updateGate(stadiumId: string, id: string, data: UpdateGateDto) {
    return this.prisma.$transaction(async (tx) => {
      const stadium = await lockStadium(tx, stadiumId);
      if (data.active === true && !stadium.active) throw VenueLayoutExceptions.inactiveParent();
      return tx.gate.update({ where: { id, stadiumId }, data });
    });
  }

  listStands(stadiumId: string, limit: number, cursor?: string) {
    return this.prisma.stand.findMany({
      where: { stadiumId, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }
}
