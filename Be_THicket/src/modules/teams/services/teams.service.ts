import { Injectable } from '@nestjs/common';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { TeamExceptions } from '../../../common/exceptions/teams.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { CreateTeamDto, UpdateTeamDto } from '../dtos/request/team.dto';
import { TeamsRepository } from '../repositories/teams.repository';
import { ImageAssetsService } from '../../media/image-assets.service';

@Injectable()
export class TeamsService {
  constructor(private readonly repository: TeamsRepository, private readonly images: ImageAssetsService) {}

  async list(query: ActiveCatalogPageDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const record = await this.repository.find(id);
    if (!record) throw TeamExceptions.notFound();
    return record;
  }

  async create({ logoImage, ...data }: CreateTeamDto) {
    const logo = await this.images.prepare('TEAM_LOGO', logoImage, data.logoUrl);
    try {
      return await this.repository.create(data, logo);
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async update(id: string, { logoImage, ...data }: UpdateTeamDto) {
    const logo = await this.images.prepare('TEAM_LOGO', logoImage, data.logoUrl);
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
      if (isPrismaError(error, 'P2003')) throw TeamExceptions.hasMatchHistory();
      this.handleWriteError(error);
    }
  }

  private handleWriteError(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw TeamExceptions.duplicateCode();
    if (isPrismaError(error, 'P2025')) throw TeamExceptions.notFound();
    if (isPrismaError(error, 'P2003')) throw TeamExceptions.invalidStadium();
    throw error;
  }
}
