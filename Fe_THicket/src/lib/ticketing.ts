import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { checkoutUpstreamTimeoutMs, isCheckoutRequest } from './checkout-request';
import { isNewsWrite, newsWriteTimeoutMs } from './news-request';
import type { ArticleImage } from './article-layout';

export type Page<T> = { items: T[]; nextCursor: string | null };
export type Team = { name: string; code: string; shortName: string | null; logoUrl: string | null };
export type Match = {
  id: string; kickoffAt: string; status: string; saleStatus: string;
  saleStartAt: string | null; saleEndAt: string | null; demo?: boolean;
  homeTeam: Team; awayTeam: Team;
  stadium: { id: string; name: string; address: string | null };
  season: { name: string; competition: { name: string } };
};
export type Seat = { id: string; number: string; row: string; section: string; stand: string; status: string };
export type TicketPrice = { price: string; ticketType: { id: string; name: string; code: string } };
export type StadiumSection = { id: string; code: string; name: string | null; capacity: number | null; available: number; homeAudience: boolean; prices: TicketPrice[] };
export type StadiumStand = {
  id: string; code: string; name: string | null; position: string | null; capacity: number | null; sections: StadiumSection[];
};
export type StadiumLayout = Match['stadium'] & { layoutUrl: string | null; capacity: number | null; stands: StadiumStand[]; maxPerOrder: number };
export type BookingPrice = TicketPrice & Pick<StadiumSection, 'id' | 'name' | 'code' | 'available'> & { standId: string; standName: string };
export type User = { id: string; fullName: string; email: string; avatarUrl: string | null; phone?: string | null };
export type Hold = { id: string; expiresAt: string };
export type Quote = { totalAmount: string; subtotal: string; discount: string };
export type Order = { id: string; code: string; status: string; totalAmount: string; expiresAt: string | null; paymentProvider?: string | null };
export type BankTransfer = {
  orderId: string; orderCode: string; paymentId: string; expiresAt: string; amount: string;
  bankName: string; accountNumber: string; accountName: string | null; content: string; qrDataUrl: string;
};
export type TransferPreview = { qrDataUrl: string; amount: string };
export type Ticket = {
  id: string; code: string; status: string;
  match: { home: string; away: string; stadium: string; kickoffAt: string };
  location: { stand: string; section: string; row: string | null; seat: string | null; gate: string | null };
};
export type News = {
  id: string; slug: string; title: string; summary: string | null; body?: string;
  imageUrl: string | null; publishedAt: string | null;
  inlineImages?: ArticleImage[];
};

export const timeZone = 'Asia/Ho_Chi_Minh';
export const viDate = new Intl.DateTimeFormat('vi-VN', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' });
export const viTime = new Intl.DateTimeFormat('vi-VN', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const money = (amount: string | bigint) => vnd.format(BigInt(amount));
export const ticketLocation = ({ stand, section, row, seat, gate }: Ticket['location']) =>
  ['Khán đài ' + stand, 'Khu ' + section, seat ? 'Hàng ' + row + ' · Ghế ' + seat : 'Chỗ ngồi tự do', gate && 'Cổng ' + gate]
    .filter(Boolean).join(' · ');

export function kickoff(match: { kickoffAt: string }) {
  const date = new Date(match.kickoffAt);
  return viTime.format(date) + ' · ' + viDate.format(date);
}

export function bookable(match: Match) {
  const now = Date.now();
  return (match.status === 'PUBLISHED' || match.status === 'SCHEDULED') &&
    ['OPEN', 'ON_SALE'].includes(match.saleStatus) &&
    (!match.saleStartAt || Date.parse(match.saleStartAt) <= now) &&
    (!match.saleEndAt || Date.parse(match.saleEndAt) > now) &&
    Date.parse(match.kickoffAt) > now;
}

export function matchLabel(match: Match) {
  if (match.status === 'POSTPONED') return 'Hoãn thi đấu';
  if (match.status === 'CANCELLED') return 'Đã hủy';
  if (bookable(match)) return 'Đang mở bán';
  if (match.status === 'IN_PROGRESS') return 'Đang thi đấu';
  if (match.status === 'COMPLETED' || Date.parse(match.kickoffAt) <= Date.now()) return 'Đã kết thúc';
  if (match.saleStatus === 'PAUSED') return 'Tạm dừng bán vé';
  if (match.saleStatus === 'CLOSED' || (match.saleEndAt && Date.parse(match.saleEndAt) <= Date.now())) return 'Đã ngừng bán';
  return 'Chưa mở bán';
}

const homeTeam = { name: 'Thanh Hóa FC', code: 'TH', shortName: 'Thanh Hóa', logoUrl: null };
export const sampleMatches: Match[] = [
  { id: 'demo-han', kickoffAt: '2027-01-16T12:00:00Z', awayTeam: { name: 'Hà Nội FC', code: 'HN', shortName: 'Hà Nội FC', logoUrl: null } },
  { id: 'demo-nam', kickoffAt: '2027-01-23T11:00:00Z', awayTeam: { name: 'Nam Định FC', code: 'NĐ', shortName: 'Nam Định', logoUrl: null } },
  { id: 'demo-hag', kickoffAt: '2027-02-06T12:15:00Z', awayTeam: { name: 'Hoàng Anh Gia Lai', code: 'GL', shortName: 'HAGL', logoUrl: null } },
].map((match, index) => ({
  ...match, homeTeam, demo: true, status: 'PUBLISHED', saleStatus: index === 0 ? 'OPEN' : 'UPCOMING',
  saleStartAt: null, saleEndAt: null, stadium: { id: 'demo', name: 'SVĐ Thanh Hóa', address: null },
  season: { name: '2026/27', competition: { name: 'V.League 1' } },
}));

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

let refreshRequest: Promise<boolean> | null = null;

const http = axios.create({
  baseURL: '/api/', allowAbsoluteUrls: false, withCredentials: true, timeout: 15_000, validateStatus: () => true,
});
const successful = (status: number) => status >= 200 && status < 300;
type ApiProblem = { message?: string | string[] };

async function requestApi<T>(path: string, config: AxiosRequestConfig, session = false) {
  const request = () => http.request<T>({ ...config, url: path });
  let response = await request();
  if (response.status === 401 && session) {
    refreshRequest ??= http.post('auth/refresh')
      .then((result) => successful(result.status)).catch(() => false).finally(() => { refreshRequest = null; });
    if (await refreshRequest) response = await request();
  }
  if (!successful(response.status)) {
    const data = response.data;
    const problem = (data instanceof Blob ? await data.text().then(JSON.parse).catch(() => null) : data) as ApiProblem | null;
    const message = Array.isArray(problem?.message) ? problem.message.join(' · ') : problem?.message;
    throw new ApiError(message ?? 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.', response.status);
  }
  return response;
}

export async function api<T>(path: string, options: { method?: string; body?: object; session?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  if (['auth/login', 'auth/google', 'auth/logout'].includes(path)) await refreshRequest;
  const response = await requestApi<T>(path, {
    method: options.method, data: options.body, signal: options.signal,
    ...(isCheckoutRequest(options.method, path) && { timeout: checkoutUpstreamTimeoutMs + 5_000 }),
    ...(isNewsWrite(options.method, path) && { timeout: newsWriteTimeoutMs + 5_000 }),
  }, options.session);
  return response.status === 204 || !String(response.headers['content-type'] ?? '').includes('application/json')
    ? undefined as T : response.data;
}

export async function payOrder(order: Order): Promise<
  { state: 'confirmed' | 'redirecting' } | { state: 'transfer'; details: BankTransfer }
> {
  const path = 'payments/orders/' + order.id + '/';
  if (order.status === 'CONFIRMED') return { state: 'confirmed' };
  if (order.totalAmount === '0') {
    await api(path + 'free', { method: 'POST', session: true });
    return { state: 'confirmed' };
  }
  if (order.paymentProvider !== 'PAYOS') {
    const details = await api<BankTransfer>(path + 'transfer', { method: 'POST', session: true });
    return { state: 'transfer', details };
  }
  const payment = await api<{ checkoutUrl: string }>(path + 'payos', { method: 'POST', session: true });
  const url = new URL(payment.checkoutUrl);
  if (url.protocol !== 'https:' || (url.hostname !== 'payos.vn' && !url.hostname.endsWith('.payos.vn'))) {
    throw new Error('Invalid checkout URL');
  }
  window.location.assign(url.href);
  return { state: 'redirecting' };
}

export async function downloadApiFile(path: string, filename: string) {
  const response = await requestApi<Blob>(path, { responseType: 'blob' }, true);
  const objectUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

export function ticketPdf(id: string) {
  return downloadApiFile('tickets/' + id + '/pdf', 'THicket-' + id + '.pdf');
}

export const errorText = (error: unknown) => error instanceof ApiError ? error.message :
  'Kết nối đang gián đoạn. Vui lòng thử lại.';

export function safeImage(value: string | null) {
  if (value && /^\/api\/(?:media|team-logos)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) return value;
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}
