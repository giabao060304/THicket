import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CashPaymentDto, ConfirmBankTransferDto, ListPaymentsDto } from '../dtos/request/payment.dto';
import { PaymentResponseDto } from '../dtos/response/payment-response.dto';
import { PaymentsService } from '../services/payments.service';

@Controller('payments')
@UsePipes(RequestValidationPipe)
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Get()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['payments:read', 'payments:reconcile'])
  async list(@Query() query: ListPaymentsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(PaymentResponseDto.from), nextCursor };
  }

  @Post('orders/:orderId/payos')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(AccessTokenGuard)
  async checkout(@Param('orderId', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return PaymentResponseDto.from(await this.service.checkout(id, request.actorId));
  }

  @Get('transfer-preview')
  @Header('Cache-Control', 'public, max-age=3600')
  previewTransfer() { return this.service.previewTransfer(); }

  @Post('orders/:orderId/transfer')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(AccessTokenGuard)
  transfer(@Param('orderId', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.transfer(id, request.actorId);
  }

  @Post(':id/confirm-transfer')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['payments:reconcile'])
  async confirmTransfer(@Param('id', ParseUUIDPipe) id: string, @Body() body: ConfirmBankTransferDto, @Req() request: AuthenticatedRequest) {
    return PaymentResponseDto.from(await this.service.confirmTransfer(id, request.actorId, body));
  }

  @Post('orders/:orderId/cash')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['sales:counter'])
  async cash(@Param('orderId', ParseUUIDPipe) id: string, @Body() body: CashPaymentDto, @Req() request: AuthenticatedRequest) {
    return PaymentResponseDto.from(await this.service.cash(id, request.actorId, body.amount));
  }

  @Post('orders/:orderId/free')
  @UseGuards(AccessTokenGuard)
  async free(@Param('orderId', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return PaymentResponseDto.from(await this.service.free(id, request.actorId));
  }

  @Post('payos/webhook')
  @HttpCode(HttpStatus.OK)
  webhook(@Body() body: unknown) { return this.service.webhook(body); }

  @Post(':id/reconcile')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['payments:reconcile'])
  async reconcile(@Param('id', ParseUUIDPipe) id: string) {
    return PaymentResponseDto.from(await this.service.reconcile(id));
  }
}
