import { Injectable } from '@nestjs/common';
import { PaymentProvider, PaymentReviewReason, PaymentState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import { TicketsService } from '../../tickets/services/tickets.service';
import type { ConfirmBankTransferDto, ListPaymentsDto } from '../dtos/request/payment.dto';
import { PaymentsRepository } from '../repositories/payments.repository';
import { PayosService } from './payos.service';
import { VietQrService } from './vietqr.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly repository: PaymentsRepository, private readonly payos: PayosService, private readonly tickets: TicketsService,
    private readonly vietQr: VietQrService,
  ) {}

  async list(query: ListPaymentsDto) { return toCursorPage(await this.repository.list(query), query.limit); }

  async get(id: string) {
    const payment = await this.repository.get(id);
    if (!payment) throw BookingExceptions.paymentNotFound();
    return payment;
  }

  async checkout(orderId: string, actorId: string) {
    this.tickets.ensureConfigured();
    this.payos.ensureCheckoutConfigured();
    const { payment, expiresAt } = await this.repository.reservePayos(orderId, actorId);
    if (payment.status !== PaymentState.PENDING) throw BookingExceptions.incompatiblePayment();
    if (payment.checkoutUrl) return payment;
    const orderCode = Number(payment.providerOrderCode);
    const amount = Number(payment.amount);
    let link: { id: string; checkoutUrl: string; qrCode: string | null };
    try {
      link = await this.payos.create(orderCode, amount, expiresAt);
    } catch {
      // The provider may already have created the link before a timeout or a parallel retry.
      const remote = await this.payos.get(orderCode);
      if (remote.orderCode !== orderCode || remote.amount !== amount || remote.status !== 'PENDING') {
        throw BookingExceptions.paymentUnavailable();
      }
      link = { id: remote.id, checkoutUrl: 'https://pay.payos.vn/web/' + encodeURIComponent(remote.id), qrCode: null };
    }
    return this.repository.storeLink(payment.id, link);
  }

  previewTransfer() { return this.vietQr.preview(); }

  async transfer(orderId: string, actorId: string) {
    this.tickets.ensureConfigured();
    const recipient = this.vietQr.recipient();
    const { payment, orderCode, expiresAt } = await this.repository.reserveBankTransfer(orderId, actorId,
      (amount, code) => this.vietQr.payload(recipient.accountNumber, amount, code));
    if (payment.status !== PaymentState.PENDING) throw BookingExceptions.incompatiblePayment();
    return {
      ...await this.vietQr.details(payment.qrCode, payment.amount, orderCode, recipient),
      paymentId: payment.id, orderId, orderCode, amount: payment.amount.toString(), expiresAt,
    };
  }

  async confirmTransfer(paymentId: string, actorId: string, body: ConfirmBankTransferDto) {
    this.tickets.ensureConfigured();
    try {
      return await this.repository.confirmBankTransfer(paymentId, actorId, BigInt(body.amount),
        body.content.toUpperCase(), body.transactionReference.toUpperCase());
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw BookingExceptions.transferReferenceUsed();
      throw error;
    }
  }

  async webhook(body: unknown) {
    const event = await this.payos.verify(body);
    return this.repository.recordReceipt({
      orderCode: BigInt(event.orderCode), paymentLinkId: event.paymentLinkId, amount: BigInt(event.amount),
      currency: event.currency, paid: event.code === '00',
      eventKey: JSON.stringify(['webhook', event.paymentLinkId, event.reference || event.transactionDateTime, event.code]),
    });
  }

  async reconcile(id: string) {
    const payment = await this.get(id);
    if (payment.provider !== PaymentProvider.PAYOS || !payment.providerOrderCode) throw BookingExceptions.incompatiblePayment();
    const orderCode = Number(payment.providerOrderCode);
    const remote = await this.payos.get(orderCode);
    if (remote.orderCode !== orderCode || (payment.providerReference && payment.providerReference !== remote.id) ||
      !Number.isSafeInteger(remote.amountPaid) || remote.amountPaid < 0) throw BookingExceptions.paymentUnavailable();
    if (remote.status === 'PAID') {
      await this.repository.recordReceipt({
        orderCode: payment.providerOrderCode, paymentLinkId: remote.id, amount: BigInt(remote.amountPaid),
        currency: 'VND', paid: true, reconciliation: true,
        eventKey: JSON.stringify(['reconcile', remote.id, remote.status, remote.amountPaid]),
        forceReview: Number(payment.amount) !== remote.amount || remote.amountRemaining !== 0
          ? PaymentReviewReason.AMOUNT_MISMATCH : undefined,
      });
    } else if (remote.status === 'CANCELLED' || remote.status === 'EXPIRED' || remote.status === 'FAILED' || remote.status === 'UNDERPAID') {
      if (remote.amountPaid > 0) {
        await this.repository.recordReceipt({
          orderCode: payment.providerOrderCode, paymentLinkId: remote.id, amount: BigInt(remote.amountPaid),
          currency: 'VND', paid: true,
          eventKey: JSON.stringify(['reconcile', remote.id, remote.status, remote.amountPaid]),
          forceReview: PaymentReviewReason.PROVIDER_NOT_CONFIRMED,
        });
      } else if (remote.status !== 'UNDERPAID') {
        await this.repository.cancelProviderAttempt(payment.id);
      }
    }
    return this.get(id);
  }

  cash(orderId: string, actorId: string, amount: string) {
    this.tickets.ensureConfigured();
    return this.repository.payDirect(orderId, actorId, BigInt(amount), true);
  }

  free(orderId: string, actorId: string) {
    this.tickets.ensureConfigured();
    return this.repository.payDirect(orderId, actorId, 0n, false);
  }
}
