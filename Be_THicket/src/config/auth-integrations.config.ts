import { ConfigurationExceptions } from '../common/exceptions/configuration.exceptions';

export function getMailConfig() {
  const { SMTP_URL: url, MAIL_FROM: from } = process.env;
  if (!url && !from) return undefined;
  if (!url || !from || !URL.canParse(url) || !['smtp:', 'smtps:'].includes(new URL(url).protocol)) {
    throw ConfigurationExceptions.invalidSmtpSettings();
  }
  return { url, from };
}

export function getFrontendOrigin(): string | undefined {
  const value = process.env.THICKET_FRONTEND_URL;
  if (!value) return undefined;
  if (!URL.canParse(value)) throw ConfigurationExceptions.invalidFrontendUrl();
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) throw ConfigurationExceptions.invalidFrontendUrl();
  return url.origin;
}
