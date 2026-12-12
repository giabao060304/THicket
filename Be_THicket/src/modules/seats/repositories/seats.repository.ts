import { Injectable } from '@nestjs/common';
import { VenueLayoutExceptions } from '../../../common/exceptions/venue-layout.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { lockStadium, validateVenueCapacity } from '../../../common/utils/venue-layout';
import { PrismaService } from '../../../database/prisma.service';
import { SeatState, type Prisma } from '../../../generated/prisma/client';
import type {
  CreateSeatDto, CreateSeatRowDto, CreateSeatsBulkDto, ListSeatRowsDto, ListSeatsDto, UpdateSeatDto, UpdateSeatRowDto,
} from '../dtos/request/seat.dto';

@Injectable()
export class SeatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ rowId, sectionId, kind, status, search, cursor, limit }: ListSeatsDto) {
    const term = escapeSearch(search);
    return this.prisma.seat.findMany({
      where: {
        rowId, row: sectionId ? { sectionId } : undefined, kind, status,
        id: cursor ? { gt: cursor } : undefined,
        number: term ? { contains: term, mode: 'insensitive' } : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  find(id: string) {
    return this.prisma.seat.findUnique({ where: { id } });
  }

  listRows({ sectionId, search, cursor, limit }: ListSeatRowsDto) {
    const term = escapeSearch(search);
    return this.prisma.seatRow.findMany({
      where: {
        sectionId, id: cursor ? { gt: cursor } : undefined,
        code: term ? { contains: term, mode: 'insensitive' } : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  findRow(id: string) {
    return this.prisma.seatRow.findUnique({ where: { id } });
  }

  createRow(data: CreateSeatRowDto) {
    return this.prisma.$transaction(async (tx) => {
      const initial = await this.sectionLocation(tx, data.sectionId);
      const stadium = await lockStadium(tx, initial.stand.stadiumId);
      await this.assertActiveSection(tx, data.sectionId, stadium.active);
      return tx.seatRow.create({ data });
    });
  }

  updateRow(id: string, data: UpdateSeatRowDto) {
    return this.prisma.$transaction(async (tx) => {
      const location = await this.rowLocation(tx, id);
      await lockStadium(tx, location.section.stand.stadiumId);
      const row = await tx.seatRow.findUniqueOrThrow({ where: { id }, select: { code: true } });
      if (data.code !== undefined && data.code !== row.code) {
        const referenced = await tx.matchSeat.findFirst({
          where: { seat: { rowId: id } }, select: { id: true },
        });
        if (referenced) throw VenueLayoutExceptions.historicalRowCode();
      }
      return tx.seatRow.update({ where: { id }, data });
    });
  }

  async create({ rowId, number, kind, status }: CreateSeatDto) {
    const [seat] = await this.createBulk({ rowId, numbers: [number], kind, status });
    return seat;
  }

  createBulk({ rowId, numbers, kind, status = SeatState.ACTIVE }: CreateSeatsBulkDto) {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.rowLocation(tx, rowId);
      const stadium = await lockStadium(tx, row.section.stand.stadiumId);
      await this.assertActiveSection(tx, row.sectionId, stadium.active);
      const seats = await tx.seat.createManyAndReturn({
        data: numbers.map((number) => ({ rowId, number, kind, status, active: status === SeatState.ACTIVE })),
      });
      await validateVenueCapacity(tx, stadium.id);
      return seats;
    });
  }

  update(id: string, data: UpdateSeatDto) {
    return this.prisma.$transaction(async (tx) => {
      const location = await tx.seat.findUnique({ where: { id }, select: { rowId: true } });
      if (!location) throw VenueLayoutExceptions.seatNotFound();
      const row = await this.rowLocation(tx, location.rowId);
      const stadium = await lockStadium(tx, row.section.stand.stadiumId);
      if (data.status === SeatState.ACTIVE) await this.assertActiveSection(tx, row.sectionId, stadium.active);
      if (data.number !== undefined) {
        const current = await tx.seat.findUniqueOrThrow({ where: { id }, select: { number: true } });
        if (current.number !== data.number && await tx.matchSeat.findFirst({ where: { seatId: id }, select: { id: true } })) {
          throw VenueLayoutExceptions.historicalSeatNumber();
        }
      }
      return tx.seat.update({
        where: { id },
        data: { ...data, active: data.status === undefined ? undefined : data.status === SeatState.ACTIVE },
      });
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.seat.delete({ where: { id }, select: { id: true } });
  }

  private async rowLocation(tx: Prisma.TransactionClient, rowId: string) {
    const row = await tx.seatRow.findUnique({
      where: { id: rowId }, select: { sectionId: true, section: { select: { stand: { select: { stadiumId: true } } } } },
    });
    if (!row) throw VenueLayoutExceptions.rowNotFound();
    return row;
  }

  private async sectionLocation(tx: Prisma.TransactionClient, sectionId: string) {
    const section = await tx.section.findUnique({
      where: { id: sectionId }, select: { active: true, stand: { select: { stadiumId: true, active: true } } },
    });
    if (!section) throw VenueLayoutExceptions.sectionNotFound();
    return section;
  }

  private async assertActiveSection(tx: Prisma.TransactionClient, sectionId: string, stadiumActive: boolean): Promise<void> {
    const section = await this.sectionLocation(tx, sectionId);
    if (!stadiumActive || !section.active || !section.stand.active) throw VenueLayoutExceptions.inactiveParent();
  }
}
