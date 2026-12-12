import { Injectable } from '@nestjs/common';
import { CatalogExceptions } from '../../../common/exceptions/catalog.exceptions';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type {
  CreateSeatDto, CreateSeatRowDto, CreateSeatsBulkDto, ListSeatRowsDto, ListSeatsDto, UpdateSeatDto, UpdateSeatRowDto,
} from '../dtos/request/seat.dto';
import { SeatsRepository } from '../repositories/seats.repository';

@Injectable()
export class SeatsService {
  constructor(private readonly repository: SeatsRepository) {}

  async list(query: ListSeatsDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const seat = await this.repository.find(id);
    if (!seat) throw VenueLayoutExceptions.seatNotFound();
    return seat;
  }

  create(data: CreateSeatDto) {
    return this.repository.create(data).catch((error: unknown) => this.handleError(error));
  }

  createBulk(data: CreateSeatsBulkDto) {
    return this.repository.createBulk(data).catch((error: unknown) => this.handleError(error));
  }

  update(id: string, data: UpdateSeatDto) {
    if (Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    return this.repository.update(id, data).catch((error: unknown) => this.handleError(error));
  }

  remove(id: string) {
    return this.repository.remove(id).catch((error: unknown) => this.handleError(error));
  }

  async listRows(query: ListSeatRowsDto) {
    return toCursorPage(await this.repository.listRows(query), query.limit);
  }

  async getRow(id: string) {
    const row = await this.repository.findRow(id);
    if (!row) throw VenueLayoutExceptions.rowNotFound();
    return row;
  }

  createRow(data: CreateSeatRowDto) {
    return this.repository.createRow(data).catch((error: unknown) => this.handleError(error, true));
  }

  updateRow(id: string, data: UpdateSeatRowDto) {
    if (Object.values(data).every((value) => value === undefined)) throw CatalogExceptions.emptyUpdate();
    return this.repository.updateRow(id, data).catch((error: unknown) => this.handleError(error, true));
  }

  private handleError(error: unknown, isRow = false): never {
    if (isPrismaError(error, 'P2002')) {
      throw isRow ? VenueLayoutExceptions.duplicateCode() : VenueLayoutExceptions.duplicateSeat();
    }
    if (isPrismaError(error, 'P2025')) {
      throw isRow ? VenueLayoutExceptions.rowNotFound() : VenueLayoutExceptions.seatNotFound();
    }
    if (isPrismaError(error, 'P2003')) throw VenueLayoutExceptions.seatInUse();
    throw error;
  }
}
