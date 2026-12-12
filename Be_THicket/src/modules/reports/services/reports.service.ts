import { Injectable } from '@nestjs/common';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import type { SalesReportDto } from '../dtos/request/sales-report.dto';
import { ReportsRepository } from '../repositories/reports.repository';

@Injectable()
export class ReportsService {
  constructor(private readonly repository: ReportsRepository) {}

  async sales(query: SalesReportDto) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (from >= to || to.getTime() - from.getTime() > 366 * 86_400_000) throw OperationsExceptions.reportDateRange();
    const result = await this.repository.read(query, from, to);
    const { occupiedSeats, inventorySeats } = result.counts;
    return { ...result, from, to, timeZone: 'Asia/Ho_Chi_Minh',
      occupancyPercent: inventorySeats ? Math.round(occupiedSeats * 10_000 / inventorySeats) / 100 : 0 };
  }

  async csv(query: SalesReportDto) {
    const report = await this.sales(query);
    const rows = [
      'period_start,collected_vnd,refunded_vnd,net_vnd',
      ...report.series.map((row) => [row.periodStart, row.collected, row.refunded, row.net].join(',')),
      ['TOTAL', report.totals.collected, report.totals.refunded, report.totals.net].join(','),
    ];
    return Buffer.from(rows.join('\r\n') + '\r\n', 'utf8');
  }
}
