import { api, money, viDate, viTime, timeZone } from '@/lib/ticketing';

export type Row = { id?: string; [key: string]: unknown };
export type Values = Record<string, string>;
export type Choice = { value: string; label: string };
export type ImageField = { upload: string; url: string; label: string; maxSide?: number; privatePreview?: boolean };
export type Lookup = { path: string; label: (item: Row) => string; key?: string; search?: boolean; filter?: (item: Row) => boolean };
export type Field = {
  name: string; label: string; type?: 'text' | 'email' | 'password' | 'number' | 'money' | 'date' |
    'datetime-local' | 'textarea' | 'boolean' | 'json' | 'csv';
  optional?: boolean; initial?: string; choices?: Choice[]; lookup?: Lookup | ((values: Values) => Lookup | undefined);
  help?: string; minLength?: number; nullable?: boolean; visible?: (values: Values) => boolean;
};
export type Mutation = {
  label: string; method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; path: string | ((row: Row, values: Values) => string);
  fields?: Field[] | ((row: Row) => Field[]); values?: (row: Row) => Row; body?: (data: Row, row: Row) => unknown;
  loadValues?: (row: Row) => Promise<Row>;
  permission?: string; confirm?: string; available?: (row: Row) => boolean;
  initialRow?: () => Row;
  images?: ImageField[];
  articleBody?: boolean;
};
export type Column = { label: string; key: string; format?: 'date' | 'time' | 'money' | 'status' | 'json' };
export type Resource = {
  title: string; description: string; path: string; columns: Column[]; search?: boolean; filters?: Field[];
  create?: Mutation; actions?: Mutation[]; detailPath?: (row: Row) => string; key?: string;
};

export const col = (key: string, label: string, format?: Column['format']): Column => ({ key, label, format });
export const field = (name: string, label: string, type?: Field['type'], optional = false): Field => ({ name, label, type, optional });
export const text = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
export function read(item: unknown, key: string): unknown {
  return key.split('.').reduce((value: unknown, name) => value && typeof value === 'object' ? (value as Row)[name] : undefined, item);
}
export const option = (value: string, label: string): Choice => ({ value, label });
export const choices = (items: Record<string, string>) => Object.entries(items).map(([value, label]) => option(value, label));
export const localDate = (date: string | Date) => new Intl.DateTimeFormat('sv-SE', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(date));
export const localTime = (date: string | Date) => new Intl.DateTimeFormat('sv-SE', {
  timeZone, hour: '2-digit', minute: '2-digit',
}).format(new Date(date));
export const vietnamTime = (value: string) => new Date(value + '+07:00').toISOString();
export const dateText = (value: string) => value && Number.isFinite(Date.parse(value))
  ? viDate.format(new Date(value)) + ' · ' + viTime.format(new Date(value)) : '—';
export const moneyText = (value: unknown) => /^-?\d+$/.test(text(value)) ? money(text(value)) : '—';
export const nameOf = (item: Row) => text(item.fullName ?? item.name ?? item.title ?? item.code ?? item.id);
export const matchName = (item: unknown) => [read(item, 'homeTeam.name'), read(item, 'awayTeam.name')].map(text).filter(Boolean).join(' – ');
export const fixtureLookup: Lookup = { path: 'matches/admin', label: (item) => matchName(item) + ' · ' + dateText(text(item.kickoffAt)) };
export const orderLookup: Lookup = { path: 'orders', label: (item) => text(item.code) + ' · ' + moneyText(item.totalAmount), search: true };
export const entity = (name: string, label: string, path: string, options: Partial<Lookup> = {}, optional = false): Field =>
  ({ name, label, optional, lookup: { path, label: nameOf, ...options } });
export const pick = (name: string, label: string, items: Record<string, string>): Field => ({ name, label, choices: choices(items) });

export function scopedApi<T>(path: string, signal?: AbortSignal) {
  return api<T>(path, { session: true, signal });
}

export function withQuery(path: string, values: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value) query.set(key, value); });
  return query.size ? path + (path.includes('?') ? '&' : '?') + query : path;
}

export const states: Record<string, string> = {
  DRAFT: 'Bản nháp', ACTIVE: 'Hoạt động', INACTIVE: 'Ngừng hoạt động', DISABLED: 'Đã vô hiệu hóa', LOCKED: 'Đã khóa',
  ENDED: 'Kết thúc', PUBLISHED: 'Đã công bố', HIDDEN: 'Đã ẩn', ARCHIVED: 'Lưu trữ',
  OPEN: 'Đang mở', ON_SALE: 'Đang bán', PAUSED: 'Tạm dừng', CLOSED: 'Đã đóng', POSTPONED: 'Tạm hoãn',
  IN_PROGRESS: 'Đang xử lý', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn',
  PENDING_PAYMENT: 'Chờ thanh toán', CONFIRMED: 'Đã xác nhận', PENDING: 'Đang chờ',
  REVIEW_REQUIRED: 'Cần đối soát', SUCCESS: 'Thành công', APPROVED: 'Đã duyệt', REJECTED: 'Đã từ chối',
  PROCESSING: 'Đang xử lý', FAILED: 'Thất bại', REFUND_PENDING: 'Chờ hoàn tiền', REFUNDED: 'Đã hoàn tiền',
  PARTIALLY_REFUNDED: 'Hoàn một phần', RESOLVED: 'Đã giải quyết', ESCALATED: 'Đã chuyển cấp',
  AVAILABLE: 'Còn trống', HELD: 'Đang giữ', SOLD: 'Đã bán', MAINTENANCE: 'Bảo trì',
  ISSUED: 'Đã phát hành', USED: 'Đã vào sân', SUSPENDED: 'Tạm khóa',
  ONLINE: 'Trực tuyến', COUNTER: 'Tại quầy', TICKET_SALES: 'Bán vé', CHECK_IN: 'Soát vé', SUPPORT: 'Hỗ trợ khách',
  MORNING: 'Ca sáng', AFTERNOON: 'Ca chiều', EVENING: 'Ca tối',
  CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản', PAYOS: 'PayOS', INTERNAL: 'Nội bộ',
  INVALID_TICKET: 'Mã vé không hợp lệ', WRONG_MATCH: 'Sai trận', WRONG_GATE: 'Sai cổng', OUTSIDE_WINDOW: 'Ngoài giờ soát vé',
  ALREADY_USED: 'Vé đã sử dụng', TICKET_UNAVAILABLE: 'Vé không thể sử dụng',
};
