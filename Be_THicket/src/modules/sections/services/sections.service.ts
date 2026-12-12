import { Injectable } from '@nestjs/common';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { CreateSectionDto, ListSectionsDto, UpdateSectionDto } from '../dtos/request/section.dto';
import { SectionsRepository } from '../repositories/sections.repository';

@Injectable()
export class SectionsService {
  constructor(private readonly repository: SectionsRepository) {}

  async list(query: ListSectionsDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const entity = await this.repository.find(id);
    if (!entity) throw VenueLayoutExceptions.sectionNotFound();
    return entity;
  }

  async create(data: CreateSectionDto) {
    try {
      return await this.repository.create(data);
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async update(id: string, data: UpdateSectionDto) {
    if (Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    try {
      return await this.repository.update(id, data);
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async listChildren(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listChildren(id, limit, cursor), limit);
  }

  async listSeats(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listSeats(id, limit, cursor), limit);
  }

  private handleWriteError(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw VenueLayoutExceptions.duplicateCode();
    if (isPrismaError(error, 'P2025')) throw VenueLayoutExceptions.sectionNotFound();
    throw error;
  }
}
