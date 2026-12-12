import { Injectable } from '@nestjs/common';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { SeasonExceptions } from '../../../common/exceptions/seasons.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { SeasonStatus } from '../../../generated/prisma/client';
import type { ListSeasonsDto } from '../dtos/request/list-seasons.dto';
import type { CreateSeasonDto, UpdateSeasonDto } from '../dtos/request/season.dto';
import { SeasonsRepository } from '../repositories/seasons.repository';

@Injectable()
export class SeasonsService {
  constructor(private readonly repository: SeasonsRepository) {}

  async list(query: ListSeasonsDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const season = await this.repository.find(id);
    if (!season) throw SeasonExceptions.notFound();
    return season;
  }

  async listMatches(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listMatches(id, limit, cursor), limit);
  }

  async create(data: CreateSeasonDto) {
    try {
      return await this.repository.create(data);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw SeasonExceptions.duplicateName();
      throw error;
    }
  }

  async update(id: string, data: UpdateSeasonDto) {
    if (Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    try {
      return await this.repository.update(id, data);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw SeasonExceptions.duplicateName();
      throw error;
    }
  }

  setStatus(id: string, status: SeasonStatus) {
    return this.repository.changeStatus(id, status);
  }
}
