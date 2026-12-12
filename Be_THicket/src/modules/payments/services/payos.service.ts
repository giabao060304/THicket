import { Injectable } from '@nestjs/common';
import { PayOS, type Webhook } from '@payos/node';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { getPayosCredentials, getPayosRedirects } from '../../../config/payos.config';

@Injectable()
export class PayosService {
  private readonly credentials = getPayosCredentials();
  private readonly client = this.credentials ? new PayOS({ ...this.credentials, timeout: 8_000, maxRetries: 0 }) : undefined;

  ensureCheckoutConfigured() {
    if (!this.client || !getPayosRedirects()) throw BookingExceptions.paymentUnavailable();
  }

  async create(orderCode: number, amount: number, expiresAt: Date) {
    const redirects = getPayosRedirects();
    if (!this.client || !redirects || !Number.isSafeInteger(amount) || amount <= 0) throw BookingExceptions.paymentUnavailable();
    try {
      const result = await this.client.paymentRequests.create({
        ...redirects, orderCode, amount, description: 'THICKET ' + orderCode,
        expiredAt: Math.floor(expiresAt.getTime() / 1000),
      });
      if (result.orderCode !== orderCode || result.amount !== amount || result.currency !== 'VND') {
        throw BookingExceptions.paymentUnavailable();
      }
      return { id: result.paymentLinkId, checkoutUrl: result.checkoutUrl, qrCode: result.qrCode };
    } catch {
      throw BookingExceptions.paymentUnavailable();
    }
  }

  async get(orderCode: number) {
    if (!this.client) throw BookingExceptions.paymentUnavailable();
    try {
      return await this.client.paymentRequests.get(orderCode);
    } catch {
      throw BookingExceptions.paymentUnavailable();
    }
  }

  async verify(body: unknown) {
    if (!this.client) throw BookingExceptions.paymentUnavailable();
    try {
      const event = await this.client.webhooks.verify(body as Webhook);
      if (!Number.isSafeInteger(event.orderCode) || event.orderCode <= 0 ||
          !Number.isSafeInteger(event.amount) || event.amount < 0 ||
          typeof event.paymentLinkId !== 'string' || !event.paymentLinkId.length || event.paymentLinkId.length > 128 ||
          typeof event.reference !== 'string' || event.reference.length > 128 ||
          typeof event.code !== 'string' || event.code.length > 10 ||
          typeof event.currency !== 'string' || event.currency.length > 10 ||
          typeof event.transactionDateTime !== 'string' || event.transactionDateTime.length > 40) {
        throw BookingExceptions.invalidWebhook();
      }
      return event;
    } catch {
      throw BookingExceptions.invalidWebhook();
    }
  }
}
