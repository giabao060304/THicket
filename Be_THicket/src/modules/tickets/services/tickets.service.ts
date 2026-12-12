import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import PDFDocument from 'pdfkit';
import { toBuffer, toDataURL } from 'qrcode';
import { OrderChannel, TicketState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { counterWorkScope } from '../../../common/utils/staff-access';
import { getMailConfig } from '../../../config/auth-integrations.config';
import type { Prisma } from '../../../generated/prisma/client';
import { orderActorScope } from '../../orders/repositories/orders.repository';
import { TicketResponseDto } from '../dtos/response/ticket-response.dto';
import type { ListTicketsDto } from '../dtos/request/list-tickets.dto';
import { TicketsRepository } from '../repositories/tickets.repository';

@Injectable()
export class TicketsService {
  private readonly mailConfig = getMailConfig();
  private readonly mailer = this.mailConfig ? createTransport({
    url: this.mailConfig.url, requireTLS: true, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  }) : undefined;

  constructor(private readonly repository: TicketsRepository) {}

  ensureConfigured() { this.repository.getSigningKey(); }
  issue(tx: Prisma.TransactionClient, lines: { id: string; matchSeatId: string | null }[]) { return this.repository.issue(tx, lines); }

  async list(actorId: string, { limit, cursor, orderId, channel }: ListTicketsDto) {
    return toCursorPage(await this.repository.list({ ...orderActorScope(actorId), id: orderId, channel }, limit, cursor), limit);
  }

  async listCounter(staffId: string, { limit, cursor, orderId }: ListTicketsDto) {
    return toCursorPage(await this.repository.list({ ...counterWorkScope(staffId), id: orderId, channel: OrderChannel.COUNTER }, limit, cursor), limit);
  }

  async get(id: string, actorId: string) {
    const ticket = await this.repository.get(id, orderActorScope(actorId));
    if (!ticket) throw BookingExceptions.ticketNotFound();
    return ticket;
  }

  async qr(id: string, actorId: string) {
    const ticket = await this.get(id, actorId);
    const value = this.getPayload(ticket);
    return { code: ticket.code, qrDataUrl: await toDataURL(value, { errorCorrectionLevel: 'M' }) };
  }

  async pdf(id: string, actorId: string) { return this.render(await this.get(id, actorId)); }

  async email(id: string, actorId: string) {
    const ticket = await this.get(id, actorId);
    const recipient = ticket.orderItem.order.customerEmail;
    if (!recipient) throw BookingExceptions.ticketRecipientMissing();
    if (!this.mailConfig || !this.mailer) throw BookingExceptions.ticketEmailUnavailable();
    const pdf = await this.render(ticket);
    try {
      await this.mailer.sendMail({
        from: this.mailConfig.from, to: recipient,
        subject: 'THicket - Ve dien tu', text: 'Ve cua ban duoc dinh kem trong email nay.',
        attachments: [{ filename: 'THicket-' + ticket.code + '.pdf', content: pdf }],
      });
    } catch {
      throw BookingExceptions.ticketEmailUnavailable();
    }
  }

  private getPayload(ticket: { code: string; status: string; qrTokenHash: string }) {
    if (ticket.status !== TicketState.ISSUED && ticket.status !== TicketState.USED) {
      throw BookingExceptions.ticketUnavailable();
    }
    return this.repository.qrPayload(ticket.code, ticket.qrTokenHash).value;
  }

  private async render(ticket: Awaited<ReturnType<TicketsService['get']>>): Promise<Buffer> {
    const qr = await toBuffer(this.getPayload(ticket), { errorCorrectionLevel: 'M', width: 300 });
    const data = TicketResponseDto.from(ticket);
    const plain = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[đĐ]/g, (c) => c === 'đ' ? 'd' : 'D');
    return new Promise((resolve, reject) => {
      const pdf = new PDFDocument({ size: 'A5', margin: 35 });
      const chunks: Buffer[] = [];
      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('error', reject);
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.fontSize(22).text('THicket | Ve dien tu');
      pdf.moveDown().fontSize(15).text(plain(data.match.home + ' - ' + data.match.away));
      pdf.fontSize(12).text(plain(data.match.stadium));
      pdf.text(new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(data.match.kickoffAt));
      pdf.moveDown().text(plain(`Cong ${data.location.gate ?? '-'} | Khan dai ${data.location.stand} | Khu ${data.location.section}`));
      pdf.text(data.location.seat
        ? plain(`Hang ${data.location.row} | Ghe ${data.location.seat}`)
        : 'Ngoi tu do trong khu vuc ghi tren ve.');
      pdf.text(`Ve ${data.code} | Don ${data.order.code} | ${data.paidAmount} VND`);
      pdf.moveDown().image(qr, { width: 160 });
      pdf.end();
    });
  }
}
