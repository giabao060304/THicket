import { Injectable } from '@nestjs/common';
import { HoldState, MatchSaleState, MatchState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { MatchExceptions } from '../../../common/exceptions/matches.exceptions';
import { lockBookingMatch, releaseHolds } from '../../../common/utils/booking-inventory';
import { lockStadium, validateVenueCapacity } from '../../../common/utils/venue-layout';
import { homeSections } from '../../../common/utils/zone-inventory';
import { homeVenue, isHomeFixture } from '../../../config/home-venue.config';
import { PrismaService } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import type { FixtureDto, ListMatchesDto } from '../dtos/request/match.dto';
import { matchDetailsSelect } from '../dtos/response/match-response.dto';

const visible = [MatchState.PUBLISHED, MatchState.IN_PROGRESS, MatchState.COMPLETED, MatchState.POSTPONED, MatchState.CANCELLED];
const transitions: Partial<Record<MatchState, MatchState[]>> = {
  [MatchState.DRAFT]: [MatchState.PUBLISHED, MatchState.CANCELLED],
  [MatchState.PUBLISHED]: [MatchState.IN_PROGRESS, MatchState.POSTPONED, MatchState.CANCELLED],
  [MatchState.POSTPONED]: [MatchState.CANCELLED],
  [MatchState.IN_PROGRESS]: [MatchState.COMPLETED, MatchState.CANCELLED],
};

@Injectable()
export class MatchesRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService,
    private readonly notifications: NotificationsService) {}

  list({ seasonId, cursor, limit }: ListMatchesDto, publicOnly: boolean) {
    return this.prisma.match.findMany({
      where: { seasonId, ...(publicOnly ? { ...homeVenue(), status: { in: visible } } : {}) },
      orderBy: [{ kickoffAt: 'asc' }, { id: 'asc' }],
      cursor: cursor ? { id: cursor } : undefined, skip: cursor ? 1 : 0, take: limit + 1, select: matchDetailsSelect,
    });
  }

  async get(id: string, publicOnly = false) {
    const match = await this.prisma.match.findUnique({ where: { id, ...(publicOnly ? { ...homeVenue(), status: { in: visible } } : {}) }, select: matchDetailsSelect });
    if (!match) throw BookingExceptions.matchNotFound();
    return match;
  }

  async homeVenue() {
    const { homeTeamId, stadiumId } = homeVenue();
    const [team, stadium] = await Promise.all([
      this.prisma.team.findFirst({ where: { id: homeTeamId, active: true }, select: { id: true, name: true } }),
      this.prisma.stadium.findFirst({ where: { id: stadiumId, active: true }, select: { id: true, name: true } }),
    ]);
    if (!team || !stadium) throw MatchExceptions.homeVenueUnavailable();
    return { team, stadium };
  }

  save(data: FixtureDto, actorId: string, id?: string) {
    const configured = homeVenue();
    if (!isHomeFixture({ homeTeamId: data.homeTeamId ?? configured.homeTeamId, stadiumId: data.stadiumId ?? configured.stadiumId })) {
      throw MatchExceptions.homeFixtureOnly();
    }
    return this.prisma.$transaction(async (tx) => {
      // Serialize scheduling changes only. Holds and payments keep their per-match lock.
      await tx.$queryRaw`SELECT true FROM pg_advisory_xact_lock(418624321)`;
      if (id && (await lockBookingMatch(tx, id)).status !== MatchState.DRAFT) throw MatchExceptions.nonDraft();
      const fixture = {
        ...data, ...configured, kickoffAt: new Date(data.kickoffAt), saleStartAt: new Date(data.saleStartAt), saleEndAt: new Date(data.saleEndAt),
      };
      await this.validateFixture(tx, fixture, id);
      if (id) {
        const old = await tx.match.findUniqueOrThrow({ where: { id }, select: { stadiumId: true, _count: { select: { matchSeatsByMatch: true, matchTicketPricesByMatch: true } } } });
        if (old.stadiumId !== fixture.stadiumId && (old._count.matchSeatsByMatch || old._count.matchTicketPricesByMatch)) {
          throw MatchExceptions.invalidSections();
        }
      }
      const match = id
        ? await tx.match.update({ where: { id }, data: fixture, select: matchDetailsSelect })
        : await tx.match.create({ data: fixture, select: matchDetailsSelect });
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: match.id, action: id ? 'MATCH_UPDATED' : 'MATCH_CREATED' });
      return match;
    });
  }

  reschedule(id: string, dates: { kickoffAt: string; saleStartAt: string; saleEndAt: string }, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT true FROM pg_advisory_xact_lock(418624321)`;
      const current = await lockBookingMatch(tx, id);
      if (current.status !== MatchState.POSTPONED) throw MatchExceptions.invalidTransition();
      if (!isHomeFixture(current)) throw MatchExceptions.homeFixtureOnly();
      const fixture = { homeTeamId: current.homeTeamId, awayTeamId: current.awayTeamId,
        stadiumId: current.stadiumId, seasonId: current.seasonId,
        kickoffAt: new Date(dates.kickoffAt), saleStartAt: new Date(dates.saleStartAt), saleEndAt: new Date(dates.saleEndAt) };
      await this.validateFixture(tx, fixture, id);
      const result = await tx.match.update({ where: { id }, data: {
        kickoffAt: fixture.kickoffAt, saleStartAt: fixture.saleStartAt, saleEndAt: fixture.saleEndAt,
        status: MatchState.PUBLISHED, saleStatus: MatchSaleState.CLOSED,
      }, select: matchDetailsSelect });
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: id, action: 'MATCH_RESCHEDULED',
        details: { before: current.kickoffAt.toISOString(), after: fixture.kickoffAt.toISOString() } });
      await this.notifyBuyers(tx, id, 'rescheduled:' + fixture.kickoffAt.toISOString(), 'Trận đấu của bạn đã đổi lịch.');
      return result;
    });
  }

  status(id: string, next: MatchState, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await lockBookingMatch(tx, id);
      if (current.status === next) return tx.match.findUniqueOrThrow({ where: { id }, select: matchDetailsSelect });
      if (!transitions[current.status as MatchState]?.includes(next)) throw MatchExceptions.invalidTransition();
      if (next === MatchState.PUBLISHED && (!current.saleStartAt || !current.saleEndAt || current.kickoffAt <= new Date()
        || !current.stadium.active || !current.homeTeam.active || !current.awayTeam.active)) throw MatchExceptions.invalidFixture();
      if (next === MatchState.IN_PROGRESS && current.kickoffAt > new Date()) throw MatchExceptions.invalidTransition();
      if (next === MatchState.CANCELLED || next === MatchState.POSTPONED) {
        const holds = await tx.seatHold.findMany({ where: { matchId: id, status: HoldState.ACTIVE }, select: { id: true } });
        await releaseHolds(tx, holds.map((hold) => hold.id), HoldState.RELEASED, new Date());
        await this.notifyBuyers(tx, id, next, next === MatchState.CANCELLED ? 'Trận đấu của bạn đã bị hủy.' : 'Trận đấu của bạn đã bị hoãn.');
      }
      const result = await tx.match.update({ where: { id }, data: {
        status: next, saleStatus: MatchSaleState.CLOSED,
      }, select: matchDetailsSelect });
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: id, action: 'MATCH_STATUS_CHANGED',
        details: { before: current.status, after: next } });
      return result;
    });
  }

  sale(id: string, next: MatchSaleState, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await lockBookingMatch(tx, id);
      if (current.status !== MatchState.PUBLISHED || next === MatchSaleState.OPEN) throw MatchExceptions.invalidTransition();
      if (next === MatchSaleState.ON_SALE) {
        if (!isHomeFixture(current)) throw MatchExceptions.homeFixtureOnly();
        if (!current.saleStartAt || !current.saleEndAt || current.saleEndAt <= new Date()
          || !current.stadium.active || !current.homeTeam.active || !current.awayTeam.active) throw MatchExceptions.invalidFixture();
        await lockStadium(tx, current.stadiumId);
        await validateVenueCapacity(tx, current.stadiumId);
        const zones = await tx.section.findMany({
          where: { ...homeSections(current.stadiumId), capacity: { gt: 0 }, matchTicketPricesBySection: { some: { matchId: id } },
            OR: [{ gate: { active: true } }, { gateId: null, stand: { gate: { active: true } } }] },
          select: { id: true, capacity: true },
        });
        if (!zones.length) throw MatchExceptions.zoneInventoryMissing();
        const rows = zones.map((zone) => Prisma.sql`(${id}::uuid, ${zone.id}::uuid, ${zone.capacity}::integer)`);
        await tx.$executeRaw`
          INSERT INTO match_sections (match_id, section_id, capacity)
          VALUES ${Prisma.join(rows)}
          ON CONFLICT (match_id, section_id) DO UPDATE SET capacity = EXCLUDED.capacity
        `;
      }
      const result = await tx.match.update({ where: { id }, data: { saleStatus: next }, select: matchDetailsSelect });
      await this.audit.record(tx, { actorId, entityType: 'match', entityId: id, action: 'MATCH_SALES_CHANGED',
        details: { before: current.saleStatus, after: next } });
      return result;
    }, { maxWait: 2_000, timeout: 9_000 });
  }

  private async validateFixture(tx: Prisma.TransactionClient, fixture: {
    seasonId: string; stadiumId: string; homeTeamId: string; awayTeamId: string; kickoffAt: Date; saleStartAt: Date; saleEndAt: Date;
  }, id?: string) {
    if (fixture.homeTeamId.toLowerCase() === fixture.awayTeamId.toLowerCase() ||
      fixture.saleStartAt >= fixture.saleEndAt || fixture.saleEndAt > fixture.kickoffAt) throw MatchExceptions.invalidFixture();
    const season = await tx.season.findUnique({
      where: { id: fixture.seasonId, status: 'ACTIVE', competition: { active: true } },
      select: { startsOn: true, endsOn: true },
    });
    const vietnamDate = new Date(fixture.kickoffAt.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (!season?.startsOn || !season.endsOn || vietnamDate < season.startsOn.toISOString().slice(0, 10)
      || vietnamDate > season.endsOn.toISOString().slice(0, 10)) throw MatchExceptions.invalidFixture();
    const stadium = await tx.stadium.findUnique({ where: { id: fixture.stadiumId, active: true }, select: { id: true } });
    const teams = await tx.team.count({ where: { id: { in: [fixture.homeTeamId, fixture.awayTeamId] }, active: true } });
    if (!stadium || teams !== 2) throw MatchExceptions.invalidFixture();
    const teamsInMatch = [fixture.homeTeamId, fixture.awayTeamId];
    const nearby = await tx.match.findFirst({
      where: { id: id ? { not: id } : undefined, status: { notIn: [MatchState.CANCELLED, MatchState.POSTPONED] },
        kickoffAt: { gt: new Date(fixture.kickoffAt.getTime() - 2 * 3_600_000), lt: new Date(fixture.kickoffAt.getTime() + 2 * 3_600_000) },
        OR: [{ stadiumId: fixture.stadiumId }, { homeTeamId: { in: teamsInMatch } }, { awayTeamId: { in: teamsInMatch } }],
      }, select: { id: true },
    });
    if (nearby) throw MatchExceptions.conflictingFixture();
  }

  private async notifyBuyers(tx: Prisma.TransactionClient, matchId: string, event: string, body: string) {
    const orders = await tx.order.findMany({
      where: { matchId, customerId: { not: null }, status: { in: ['CONFIRMED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED'] } },
      distinct: ['customerId'], select: { customerId: true },
    });
    await this.notifications.enqueueBatch(tx, orders.flatMap(({ customerId }) => customerId ? [{
      userId: customerId, key: 'match:' + matchId + ':' + event + ':' + customerId, title: 'Cập nhật lịch thi đấu', body, email: true,
    }] : []));
  }
}
