import { Injectable } from '@nestjs/common';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { CompetitionExceptions } from '../../../common/exceptions/competitions.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { CreateCompetitionDto, UpdateCompetitionDto } from '../dtos/request/competition.dto';
import { CompetitionsRepository } from '../repositories/competitions.repository';
import { ImageAssetsService } from '../../media/image-assets.service';

@Injectable()
export class CompetitionsService {
  constructor(private readonly repository: CompetitionsRepository, private readonly images: ImageAssetsService) {}

  async list(query: ActiveCatalogPageDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const record = await this.repository.find(id);
    if (!record) throw CompetitionExceptions.notFound();
    return record;
  }

  async create({ logoImage, ...data }: CreateCompetitionDto) {
    const logo = await this.images.prepare('COMPETITION_LOGO', logoImage, data.logoUrl);
    try {
      return await this.repository.create(data, logo);
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async update(id: string, { logoImage, ...data }: UpdateCompetitionDto) {
    const logo = await this.images.prepare('COMPETITION_LOGO', logoImage, data.logoUrl);
    if (logo.url === undefined && Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    try {
      return await this.repository.update(id, data, logo);
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.repository.remove(id);
    } catch (error) {
      if (isPrismaError(error, 'P2003')) throw CompetitionExceptions.hasSeasons();
      this.handleWriteError(error);
    }
  }

  async listSeasons(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listSeasons(id, limit, cursor), limit);
  }

  async listMatches(id: string, { limit, cursor }: CursorPageDto) {
    await this.get(id);
    return toCursorPage(await this.repository.listMatches(id, limit, cursor), limit);
  }

  private handleWriteError(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw CompetitionExceptions.duplicate();
    if (isPrismaError(error, 'P2025')) throw CompetitionExceptions.notFound();
    throw error;
  }
}
