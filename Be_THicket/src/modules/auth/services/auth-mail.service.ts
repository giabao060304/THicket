import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { getFrontendOrigin, getMailConfig } from '../../../config/auth-integrations.config';
import { AuthExceptions } from '../../../common/exceptions/auth.exceptions';

@Injectable()
export class AuthMailService {
  private readonly logger = new Logger(AuthMailService.name);
  private readonly config = getMailConfig();
  private readonly frontendOrigin = getFrontendOrigin();
  private readonly transport = this.config ? createTransport({
    url: this.config.url, requireTLS: true,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  }) : undefined;

  get configured(): boolean {
    return Boolean(this.transport);
  }

  async send(email: string, token: string, type: 'verification' | 'reset'): Promise<void> {
    if (!this.config || !this.transport) throw AuthExceptions.emailDeliveryUnavailable();
    const action = type === 'verification' ? 'xác thực email' : 'đặt lại mật khẩu';
    const link = this.frontendOrigin ? new URL(type === 'verification' ? '/verify-email' : '/reset-password', this.frontendOrigin) : undefined;
    link?.searchParams.set('token', token);
    try {
      await this.transport.sendMail({
        from: this.config.from,
        to: email,
        subject: type === 'verification' ? 'THicket - Xác thực email' : 'THicket - Đặt lại mật khẩu',
        text: [link ? 'Mở liên kết để ' + action + ':\n' + link.href : 'Mã ' + action + ' của bạn: ' + token,
          'Nếu bạn không yêu cầu, hãy bỏ qua email này.'].join('\n\n'),
      });
    } catch {
      this.logger.error('Authentication email delivery failed.');
      throw AuthExceptions.emailDeliveryUnavailable();
    }
  }
}
