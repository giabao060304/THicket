import { Injectable } from '@nestjs/common';
import { MatchSeatState, MatchState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { MatchExceptions } from '../../../common/exceptions/matches.exceptions';
import { expireMatchHolds, lockBookingMatch, readBookingInteger } from '../../../common/utils/booking-inventory';
import { homeSections, zoneAvailability } from '../../../common/utils/zone-inventory';
import { homeVenue, isHomeFixture } from '../../../config/home-venue.config';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import type { MatchPriceDto, MatchSeatPageDto } from '../dtos/request/match-seat.dto';
import { publicSeatSelect, stadiumLayoutSelect } from '../dtos/response/match-seat-response.dto';

@Injectable()
export class MatchSeatsRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService) {}

  async list(matchId: string, query: MatchSeatPageDto) {
    await this.publicMatch(matchId);
    const where: Prisma.MatchSeatWhereInput = {
      matchId, id: query.cursor ? { gt: query.cursor } : undefined,
      seat: { active: query.availableOnly ? true : undefined, row: { section: {
        id: query.sectionId, active: query.availableOnly ? true : undefined,
        stand: query.availableOnly ? { active: true } : undefined,
      } } },
      OR: query.availableOnly ? [{ status: MatchSeatState.AVAILABLE },
        { status: MatchSeatState.HELD, holdExpiresAt: { lte: new Date() } }] : undefined,
    };
    return this.prisma.matchSeat.findMany({ where, orderBy: { id: 'asc' }, take: query.limit + 1, select: publicSeatSelect });
  }

  async prices(matchId: string) {
    await this.publicMatch(matchId);
    const rows = await this.prisma.matchTicketPrice.findMany({
      where: { matchId, section: { active: true, stand: { active: true } } },
      select: { price: true, section: { select: { id: true, code: true, name: true, stand: { select: { code: true } } } },
        ticketType: { select: { id: true, code: true, name: true } } },
      orderBy: [{ price: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ price, ...row }) => ({ ...row, price: price.toString() }));
  }

  async layout(matchId: string) {
    const scope = homeVenue();
    const match = await this.prisma.match.findUnique({
      where: { id: matchId, ...scope, status: MatchState.PUBLISHED, stadium: { active: true } },
      select: { stadium: { select: stadiumLayoutSelect(matchId) } },
    });
    if (!match) throw BookingExceptions.matchNotFound();
    const [availability, settings] = await Promise.all([
      zoneAvailability(this.prisma, matchId),
      this.prisma.setting.findMany({ where: { key: 'ticket.max_per_order' }, select: { key: true, value: true } }),
    ]);
    return { stadium: match.stadium, availability, maxPerOrder: readBookingInteger(settings, 'ticket.max_per_order', 6, 6) };
  }

  async homeLayout() {
    const { stadiumId } = homeVenue();
    const stadium = await this.prisma.stadium.findUnique({ where: { id: stadiumId, active: true }, select: stadiumLayoutSelect() });
    if (!stadium) throw MatchExceptions.homeVenueUnavailable();
    return stadium;
  }

  generate(matchId: string, ids: string[], actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, matchId);
      if (match.status !== MatchState.DRAFT && match.status !== MatchState.PUBLISHED) throw MatchExceptions.invalidTransition();
      const sections = await tx.section.findMany({ where: { id: { in: ids }, active: true,
        stand: { active: true, stadiumId: match.stadiumId } }, select: { id: true } });
      if (!match.stadium.active || sections.length !== ids.length) throw MatchExceptions.invalidSections();
      const sectionsIds = sections.map(({ id }) => id);
      const seats = await tx.seat.findMany({ where: { active: true, row: { sectionId: { in: sectionsIds } } }, select: { id: true } });
      const before = await tx.matchSeat.count({ where: { matchId } });
      const existing = await tx.matchSeat.count({ where: { matchId, seat: { active: true, row: { sectionId: { in: sectionsIds } } } } });
      const stadium = await tx.stadium.findUniqueOrThrow({ where: { id: match.stadiumId }, select: { capacity: true } });
      if (stadium.capacity === null || before + seats.length - existing > stadium.capacity) throw MatchExceptions.invalidSections();
      let created = 0;
      for (let i = 0; i < seats.length; i += 1000) {
        const result = await tx.matchSeat.createMany({
          data: seats.slice(i, i + 1000).map(({ id: seatId }) => ({ matchId, seatId })),
          skipDuplicates: true,
        });
        created += result.count;
      }
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: matchId, action: 'MATCH_SEATS_GENERATED', details: { created } });
      return { created };
    }, { timeout: 20_000 });
  }

  savePrice(matchId: string, body: MatchPriceDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, matchId);
      if (!isHomeFixture(match)) throw MatchExceptions.homeFixtureOnly();
      if (match.status !== MatchState.DRAFT && match.status !== MatchState.PUBLISHED) throw MatchExceptions.invalidTransition();
      const section = await tx.section.findFirst({ where: { id: body.sectionId, ...homeSections(match.stadiumId) },
        select: { id: true } });
      if (!section) throw MatchExceptions.invalidSections();
      const ticketType = await tx.ticketType.upsert({ where: { code: body.ticketTypeCode }, update: {},
        create: { code: body.ticketTypeCode, name: body.ticketTypeName } });
      const sold = await tx.orderItem.findFirst({ where: { ticketTypeId: ticketType.id, order: { matchId },
        OR: [{ matchSeat: { seat: { row: { sectionId: section.id } } } }, { matchSection: { sectionId: section.id } }] },
        select: { id: true } });
      if (sold) throw MatchExceptions.priceLocked();
      const price = BigInt(body.price);
      const key = { matchId, sectionId: section.id, ticketTypeId: ticketType.id };
      const prior = await tx.matchTicketPrice.findUnique({ where: { matchId_sectionId_ticketTypeId: key }, select: { price: true } });
      const result = await tx.matchTicketPrice.upsert({ where: { matchId_sectionId_ticketTypeId: key },
        create: { ...key, price }, update: { price } });
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: matchId, action: 'MATCH_PRICE_SAVED',
        details: { sectionId: section.id, ticketTypeId: ticketType.id, before: prior?.price.toString() ?? null, after: body.price } });
      return { ...result, price: result.price.toString() };
    });
  }

  setLock(matchId: string, id: string, locked: boolean, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, matchId);
      await expireMatchHolds(tx, matchId, new Date());
      const state = locked ? MatchSeatState.LOCKED : MatchSeatState.AVAILABLE;
      const seat = await tx.matchSeat.updateMany({ where: { id, matchId, status: { in: [MatchSeatState.AVAILABLE, MatchSeatState.LOCKED] } },
        data: { status: state } });
      if (!seat.count) throw BookingExceptions.seatsUnavailable();
      await this.audit.record(tx, { actorId, entityType: 'match-seat', entityId: id, action: locked ? 'MATCH_SEAT_LOCKED' : 'MATCH_SEAT_UNLOCKED' });
      return { id, status: state };
    });
  }

  private async publicMatch(id: string) {
    const match = await this.prisma.match.findUnique({ where: { id, ...homeVenue(), status: MatchState.PUBLISHED }, select: { id: true } });
    if (!match) throw BookingExceptions.matchNotFound();
  }
}
