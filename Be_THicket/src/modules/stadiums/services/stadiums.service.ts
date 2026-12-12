import { Injectable } from '@nestjs/common';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { CreateGateDto, UpdateGateDto } from '../dtos/request/gate.dto';
import type { CreateStadiumDto, UpdateStadiumDto } from '../dtos/request/stadium.dto';
import { StadiumsRepository } from '../repositories/stadiums.repository';
import { ImageAssetsService } from '../../media/image-assets.service';

@Injectable()
export class StadiumsService {
  constructor(private readonly repository: StadiumsRepository, private readonly images: ImageAssetsService) {}

  async list(query: ActiveCatalogPageDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const stadium = await this.repository.find(id);
    if (!stadium) throw VenueLayoutExceptions.stadiumNotFound();
    return stadium;
  }

  async create({ stadiumImage, layoutImage, ...data }: CreateStadiumDto) {
    const [photo, map] = await Promise.all([
      this.images.prepare('STADIUM_PHOTO', stadiumImage, data.imageUrl),
      this.images.prepare('STADIUM_MAP', layoutImage, data.layoutUrl),
    ]);
    return this.repository.create(data, photo, map);
  }

  async update(id: string, { stadiumImage, layoutImage, ...data }: UpdateStadiumDto) {
    const [photo, map] = await Promise.all([
      this.images.prepare('STADIUM_PHOTO', stadiumImage, data.imageUrl),
      this.images.prepare('STADIUM_MAP', layoutImage, data.layoutUrl),
    ]);
    if (photo.url === undefined && map.url === undefined && Object.values(data).every((value) => value === undefined)) {
      throw CatalogExceptions.emptyUpdate();
    }
    return this.repository.update(id, data, photo, map);
  }

  async listGates(id: string, query: ActiveCatalogPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listGates(id, query), query.limit);
  }

  async createGate(id: string, data: CreateGateDto) {
    try {
      return await this.repository.createGate(id, data);
    } catch (error) {
      this.handleGateError(error);
    }
  }

  async updateGate(id: string, gateId: string, data: UpdateGateDto) {
    if (Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    try {
      return await this.repository.updateGate(id, gateId, data);
    } catch (error) {
      this.handleGateError(error);
    }
  }

  async listStands(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listStands(id, limit, cursor), limit);
  }

  private handleGateError(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw VenueLayoutExceptions.duplicateCode();
    if (isPrismaError(error, 'P2025')) throw VenueLayoutExceptions.gateNotFound();
    throw error;
  }
}
