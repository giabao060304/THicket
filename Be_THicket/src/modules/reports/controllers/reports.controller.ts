import { Controller, Get, Query, StreamableFile, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { SalesReportDto } from '../dtos/request/sales-report.dto';
import { ReportsService } from '../services/reports.service';

@Controller('reports')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['reports:read'])
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('sales')
  sales(@Query() query: SalesReportDto) { return this.service.sales(query); }

  @Get('sales.csv')
  async csv(@Query() query: SalesReportDto) {
    return new StreamableFile(await this.service.csv(query), {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="thicket-sales.csv"',
    });
  }
}
