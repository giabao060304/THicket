import { Injectable } from '@nestjs/common';
import { MatchSeatState, OrderState, PaymentState, TicketState } from '../../../common/enums/booking.enums';
import { RefundState } from '../../../common/enums/operations.enums';
import { PrismaService } from '../../../database/prisma.service';
import type { SalesReportDto } from '../dtos/request/sales-report.dto';
import type { ReportMetricsDto } from '../dtos/response/sales-report-response.dto';

@Injectable()
export class ReportsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async read(query: SalesReportDto, from: Date, to: Date): Promise<ReportMetricsDto> {
    const [result] = await this.prisma.$queryRaw<{ metrics: ReportMetricsDto }[]>`
      WITH filters AS (
        SELECT ${from}::timestamptz AS from_time, ${to}::timestamptz AS to_time,
          ${query.matchId ?? null}::uuid AS match_id, ${query.channel ?? null}::text AS channel,
          ${query.provider ?? null}::text AS provider
      ), scoped_orders AS (
        SELECT o.id, o.created_at, o.status, o.channel, o.customer_id
        FROM orders o CROSS JOIN filters f
        WHERE (f.match_id IS NULL OR o.match_id = f.match_id) AND (f.channel IS NULL OR o.channel = f.channel)
      ), paid AS (
        SELECT p.order_id, p.amount, p.paid_at, o.channel, p.provider, o.customer_id
        FROM payments p JOIN scoped_orders o ON o.id = p.order_id CROSS JOIN filters f
        WHERE p.status = ${PaymentState.SUCCESS} AND p.paid_at >= f.from_time AND p.paid_at < f.to_time
          AND (f.provider IS NULL OR p.provider = f.provider)
      ), refunded AS (
        SELECT r.amount, r.completed_at, o.channel, p.provider
        FROM refunds r JOIN scoped_orders o ON o.id = r.order_id JOIN payments p ON p.id = r.payment_id
        CROSS JOIN filters f
        WHERE r.status = ${RefundState.SUCCESS} AND r.completed_at >= f.from_time AND r.completed_at < f.to_time
          AND (f.provider IS NULL OR p.provider = f.provider)
      ), ledger AS (
        SELECT paid_at AS event_at, channel, provider, amount AS collected, 0::bigint AS returned FROM paid
        UNION ALL
        SELECT completed_at, channel, provider, 0::bigint, amount FROM refunded
      ), periods AS (
        SELECT date_trunc(${query.period}::text, event_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS bucket,
          SUM(collected) AS collected, SUM(returned) AS returned FROM ledger GROUP BY 1
      ), channels AS (
        SELECT channel, provider, SUM(collected) AS collected, SUM(returned) AS returned FROM ledger GROUP BY 1, 2
      ), inventory_rows AS (
        SELECT ms.match_id, CASE WHEN area.id IS NULL THEN 1 ELSE 0 END AS seats,
          CASE WHEN ms.status = ${MatchSeatState.SOLD} THEN 1 ELSE 0 END AS occupied
        FROM match_seats ms JOIN seats s ON s.id = ms.seat_id JOIN seat_rows sr ON sr.id = s.row_id
          LEFT JOIN match_sections area ON area.match_id = ms.match_id AND area.section_id = sr.section_id
        UNION ALL
        SELECT area.match_id, area.capacity AS seats, COUNT(t.id) AS occupied
        FROM match_sections area LEFT JOIN order_items i ON i.match_section_id = area.id
          LEFT JOIN tickets t ON t.order_item_id = i.id AND t.status <> ${TicketState.REFUNDED}
        GROUP BY area.id
      ), inventory AS (
        SELECT COALESCE(SUM(i.seats), 0) AS seats, COALESCE(SUM(i.occupied), 0) AS occupied
        FROM inventory_rows i JOIN matches m ON m.id = i.match_id CROSS JOIN filters f
        WHERE (f.match_id IS NOT NULL AND m.id = f.match_id)
          OR (f.match_id IS NULL AND m.kickoff_at >= f.from_time AND m.kickoff_at < f.to_time)
      )
      SELECT jsonb_build_object(
        'totals', (SELECT jsonb_build_object(
          'collected', COALESCE(SUM(collected), 0)::text, 'refunded', COALESCE(SUM(returned), 0)::text,
          'net', COALESCE(SUM(collected - returned), 0)::text) FROM ledger),
        'series', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'periodStart', to_char(bucket, 'YYYY-MM-DD'), 'collected', collected::text, 'refunded', returned::text,
          'net', (collected - returned)::text) ORDER BY bucket), '[]'::jsonb) FROM periods),
        'channels', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'channel', channel, 'provider', provider, 'collected', collected::text, 'refunded', returned::text,
          'net', (collected - returned)::text) ORDER BY channel, provider), '[]'::jsonb) FROM channels),
        'counts', jsonb_build_object(
          'confirmedOrders', (SELECT COUNT(DISTINCT order_id) FROM paid),
          'uniqueBuyers', (SELECT COUNT(DISTINCT customer_id) FROM paid),
          'expiredOrders', (SELECT COUNT(*) FROM scoped_orders o CROSS JOIN filters f
            WHERE o.status = ${OrderState.EXPIRED} AND o.created_at >= f.from_time AND o.created_at < f.to_time
              AND f.provider IS NULL),
          'cancelledOrders', (SELECT COUNT(*) FROM scoped_orders o CROSS JOIN filters f
            WHERE o.status = ${OrderState.CANCELLED} AND o.created_at >= f.from_time AND o.created_at < f.to_time
              AND f.provider IS NULL),
          'soldTickets', (SELECT COUNT(*) FROM tickets t JOIN order_items i ON i.id = t.order_item_id
            WHERE EXISTS (SELECT 1 FROM paid p WHERE p.order_id = i.order_id)),
          'registeredCustomers', (SELECT COUNT(*) FROM users u CROSS JOIN filters f
            WHERE u.created_at >= f.from_time AND u.created_at < f.to_time
              AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                WHERE ur.user_id = u.id AND r.code = 'CUSTOMER')),
          'admissions', (SELECT COUNT(*) FROM ticket_check_ins c CROSS JOIN filters f
            WHERE c.success AND c.created_at >= f.from_time AND c.created_at < f.to_time
              AND (f.match_id IS NULL OR c.match_id = f.match_id)),
          'inventorySeats', (SELECT seats FROM inventory), 'occupiedSeats', (SELECT occupied FROM inventory)
        )
      ) AS metrics
    `;
    return result.metrics;
  }
}
