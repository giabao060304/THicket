import { Injectable } from '@nestjs/common';
import { toDataURL } from 'qrcode';
import { QRPay } from 'vietnam-qr-pay';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { transferContent } from '../transfer-content';

const tpBankBin = '970423';
const imageOptions = { width: 280, margin: 4, errorCorrectionLevel: 'M' as const };

@Injectable()
export class VietQrService {
  private readonly previewImage = toDataURL('THICKET DEMO - KHONG CHUYEN TIEN', imageOptions);

  recipient() {
    const accountNumber = process.env.TPBANK_ACCOUNT_NUMBER?.trim();
    const accountName = process.env.TPBANK_ACCOUNT_NAME?.trim();
    if (!accountNumber || !/^\d{6,19}$/.test(accountNumber) || !accountName || accountName.length > 80) {
      throw BookingExceptions.transferUnavailable();
    }
    return { accountNumber, accountName };
  }

  payload(accountNumber: string, amount: bigint, orderCode: string) {
    return QRPay.initVietQR({
      bankBin: tpBankBin, bankNumber: accountNumber, amount: amount.toString(), purpose: transferContent(orderCode),
    }).build();
  }

  async details(payload: string | null, amount: bigint, orderCode: string, configured: ReturnType<VietQrService['recipient']>) {
    if (!payload) throw BookingExceptions.transferUnavailable();
    const qr = new QRPay(payload);
    const accountNumber = qr.consumer.bankNumber;
    const content = transferContent(orderCode);
    if (!qr.isValid || qr.consumer.bankBin !== tpBankBin || !accountNumber || qr.amount !== amount.toString() ||
      qr.additionalData.purpose !== content) throw BookingExceptions.transferUnavailable();
    return {
      bankName: 'TPBank', accountNumber,
      accountName: accountNumber === configured.accountNumber ? configured.accountName : null,
      content, qrDataUrl: await toDataURL(payload, imageOptions),
    };
  }

  async preview() {
    return { qrDataUrl: await this.previewImage };
  }
}
