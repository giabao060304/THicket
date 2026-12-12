import { NextRequest, NextResponse } from 'next/server';
import { checkoutUpstreamTimeoutMs, isCheckoutRequest } from '@/lib/checkout-request';
import { isNewsWrite, newsWriteLimit, newsWriteTimeoutMs } from '@/lib/news-request';

const id = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const setting = '[a-z][a-z0-9_.-]{0,119}';
const venueCatalog = '(?:stadiums|stands|sections|seats)';
const match = (path: string, pattern: string) => new RegExp('^(?:' + pattern + ')$', 'i').test(path);
const routes: Record<string, string> = {
  GET: ['matches', 'matches/home-venue', 'matches/' + id, 'match-seats/venue-layout', 'match-seats/' + id + '(?:/prices|/layout|/zones)?', 'seat-holds/cart/' + id,
    'users(?:/me(?:/access)?|/directory/(?:shifts|support|notifications)|/' + id + '/roles)?',
    'tickets(?:/counter/me|/' + id + '(?:/qr|/pdf)?)?', 'orders(?:/admin|/counter/me|/' + id + ')?',
    'news(?:/admin(?:/' + id + ')?|/[a-z0-9-]+)?', 'payments(?:/transfer-preview)?',
    'matches/admin', '(?:teams|competitions|seasons|promotions)', venueCatalog, 'stands/' + id,
    'team-logos/' + id, 'media/(?:preview/)?' + id,
    'stadiums/' + id + '/gates', 'seats/rows',
    'roles(?:/catalog/permissions|/' + id + '/permissions)?', 'settings', 'audit-logs(?:/' + id + ')?',
    'staff-assignments(?:/me|/gates/' + id + ')?', 'check-ins(?:/me|/stats)?', 'refunds(?:/admin)?',
    'support(?:/queue|/assigned|/' + id + '/(?:admin/)?(?:messages|order))?',
    'notifications(?:/failed)?', 'reports/sales(?:[.]csv)?'].join('|'),
  POST: ['auth/(?:login|register|refresh|logout|google|verify-email|resend-verification|forgot-password|reset-password|change-password)',
    'seat-holds(?:/counter)?', 'orders(?:/quote)?', 'payments/orders/' + id + '/(?:payos|free|transfer|cash)',
    'payments/' + id + '/(?:reconcile|confirm-transfer)', 'tickets/' + id + '/email',
    'users/staff', 'roles', 'settings/' + setting + '/reset', '(?:matches|teams|competitions|seasons|promotions|news)', venueCatalog,
    'stadiums/' + id + '/gates', 'seats/(?:rows|bulk)', 'match-seats/' + id + '/generate',
    'staff-assignments(?:/me/' + id + '/(?:start|end))?', 'check-ins', 'refunds(?:/on-behalf)?', 'support',
    'support/' + id + '/(?:messages|reopen|tickets/' + id + '/email)', 'notifications(?:/' + id + '/retry)?'].join('|'),
  PUT: ['users/' + id + '/roles', 'roles/' + id + '/permissions', 'settings/' + setting, 'seat-holds/cart/' + id,
    '(?:matches|promotions|news|staff-assignments)/' + id, 'match-seats/' + id + '/prices'].join('|'),
  PATCH: ['users/(?:me|' + id + '(?:/status)?)', '(?:roles|teams|competitions|stadiums|stands|sections)/' + id,
    'seasons/' + id + '(?:/status)?', 'matches/' + id + '/(?:status|sales|reschedule)', 'stadiums/' + id + '/gates/' + id,
    'seats/(?:rows/)?' + id, 'match-seats/' + id + '/seats/' + id, 'promotions/' + id + '/active',
    'refunds/' + id + '/status', 'support/' + id + '/(?:assignee|status|admin/status)',
    'notifications/(?:read-all|' + id + '/read)', 'news/' + id + '/(?:publish|hide)'].join('|'),
  DELETE: ['(?:seat-holds|orders|roles|teams|competitions|seats|staff-assignments|news)/' + id, 'settings/' + setting].join('|'),
};
const signed = /^auth\/(?:login|google|refresh)$/;
const access = 'thicket_access';
const refresh = 'thicket_refresh';
const maxInput = 24_000;

type AuthResult = {
  accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresIn?: number;
  user?: { id: string; fullName: string; email: string };
};
type Context = { params: Promise<{ path: string[] }> };
const headers = { 'Cache-Control': 'private, no-store' };
const fail = (message: string, status: number) => NextResponse.json({ message }, { status, headers });

function expire(response: NextResponse) {
  for (const name of [access, refresh]) response.cookies.set(name, '', { path: '/', maxAge: 0 });
  return response;
}

async function readInput(request: NextRequest, limit: number) {
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let result = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return result + decoder.decode();
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new Error('Request body too large');
      }
      result += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

async function proxy(request: NextRequest, context: Context) {
  const path = (await context.params).path.join('/');
  const method = request.method;
  if (!routes[method] || !match(path, routes[method])) return fail('Không tìm thấy tài nguyên.', 404);
  const publicImage = method === 'GET' && match(path, '(?:team-logos|media)/' + id);
  if (method !== 'GET') {
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    let sameHost = false;
    if (origin) {
      try { sameHost = new URL(origin).host === request.headers.get('host'); } catch { /* invalid origin */ }
    }
    if ((origin && !sameHost) || site === 'cross-site') return fail('Yêu cầu không hợp lệ.', 403);
  }

  const upstreamHeaders = new Headers({ Accept: 'application/json, application/pdf, text/csv' });
  const token = request.cookies.get(access)?.value;
  if (token && !publicImage && (!path.startsWith('auth/') || path === 'auth/change-password')) upstreamHeaders.set('Authorization', 'Bearer ' + token);
  const retire = path === 'auth/logout';
  const renew = path === 'auth/refresh';
  let body: string | undefined;
  if (retire || renew) {
    const refreshToken = request.cookies.get(refresh)?.value;
    if (!refreshToken) return retire ? expire(new NextResponse(null, { status: 204, headers })) : fail('Phiên đăng nhập đã hết hạn.', 401);
    body = JSON.stringify({ refreshToken });
  } else if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    const hasImages = match(path, '(?:news|teams|competitions|stadiums)(?:/' + id + ')?|users/(?:me|' + id + ')');
    const limit = hasImages ? newsWriteLimit : maxInput;
    try { body = await readInput(request, limit); } catch { return fail('Nội dung yêu cầu quá lớn.', 413); }
  }
  if (body) upstreamHeaders.set('Content-Type', 'application/json');
  const checkout = isCheckoutRequest(method, path);
  try {
    const base = (process.env.THICKET_API_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');
    const upstream = await fetch(base + '/' + path + request.nextUrl.search, {
      method, headers: upstreamHeaders, body, cache: 'no-store', redirect: 'manual',
      signal: AbortSignal.timeout(checkout ? checkoutUpstreamTimeoutMs : isNewsWrite(method, path) ? newsWriteTimeoutMs : 12_000),
    });
    if (retire && (upstream.ok || upstream.status === 401)) return expire(new NextResponse(null, { status: 204, headers }));
    if (renew && upstream.status === 401) return expire(fail('Phiên đăng nhập đã hết hạn.', 401));
    if (signed.test(path) && upstream.ok) {
      const session = await upstream.json() as AuthResult;
      const refreshExpiresIn = session.refreshExpiresIn ?? 30 * 24 * 60 * 60;
      if (!session.accessToken || !session.refreshToken || !Number.isInteger(session.expiresIn) || session.expiresIn < 1 ||
        !Number.isInteger(refreshExpiresIn) || refreshExpiresIn < 1) {
        return fail('Phản hồi đăng nhập không hợp lệ.', 502);
      }
      const response = NextResponse.json({ user: session.user ?? null }, { headers });
      const secure = process.env.THICKET_SECURE_COOKIES === 'true' || request.nextUrl.protocol === 'https:';
      const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
      response.cookies.set(access, session.accessToken, { ...cookie, maxAge: session.expiresIn });
      response.cookies.set(refresh, session.refreshToken, { ...cookie, maxAge: refreshExpiresIn });
      return response;
    }
    if (upstream.status >= 300 && upstream.status < 400) return fail('Phản hồi dịch vụ không hợp lệ.', 502);
    const passthrough = new Headers(headers);
    if (publicImage && upstream.ok) {
      const cache = upstream.headers.get('cache-control');
      if (cache) passthrough.set('Cache-Control', cache);
      passthrough.set('X-Content-Type-Options', 'nosniff');
    }
    for (const name of ['content-type', 'content-disposition']) {
      const value = upstream.headers.get(name);
      if (value) passthrough.set(name, value);
    }
    return new NextResponse(upstream.body, { status: upstream.status, headers: passthrough });
  } catch (error) {
    if (checkout && error instanceof Error && error.name === 'TimeoutError') {
      return fail('Chưa nhận được kết quả xử lý. Kiểm tra trạng thái đơn trước khi xác nhận lại.', 504);
    }
    return fail('Dịch vụ THicket đang gián đoạn. Vui lòng thử lại.', 502);
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
