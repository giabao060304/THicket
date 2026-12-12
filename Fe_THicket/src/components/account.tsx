'use client';

import Image from 'next/image';
import { ArrowRight, Download, Mail, QrCode, Ticket as TicketIcon } from 'lucide-react';
import { googleLogout } from '@react-oauth/google';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api, ApiError, errorText, kickoff, money, payOrder, safeImage, ticketLocation, ticketPdf } from '@/lib/ticketing';
import type { BankTransfer, Order, Page, Ticket, User } from '@/lib/ticketing';
import { currentUserQuery } from '@/lib/session';
import { Modal } from './modal';
import { GoogleSignInButton } from './google-sign-in-button';
import { BankTransferPanel } from './bank-transfer-panel';

type AccountMode = 'login' | 'register' | 'tickets' | 'verify' | 'reset';
type FormMode = AccountMode | 'forgot' | 'resend';

const labels: Record<FormMode, string> = {
  login: 'Đăng nhập', register: 'Đăng ký', tickets: 'Vé của tôi',
  verify: 'Xác thực email', reset: 'Đặt lại mật khẩu', forgot: 'Quên mật khẩu', resend: 'Gửi lại email xác thực',
};
const ticketStatus: Record<string, string> = { ISSUED: 'Có hiệu lực', VALID: 'Có hiệu lực', USED: 'Đã vào sân', CANCELED: 'Đã hủy', CANCELLED: 'Đã hủy', REFUNDED: 'Đã hoàn tiền' };
const orderStatus: Record<string, string> = { PENDING_PAYMENT: 'Chờ thanh toán', CONFIRMED: 'Đã xác nhận', CANCELLED: 'Đã hủy', EXPIRED: 'Đã hết hạn', REFUNDED: 'Đã hoàn tiền' };

export function TicketList({ user, logout, initialTab = 'tickets', fixedTab = false }: {
  user: User; logout?: () => void; initialTab?: 'tickets' | 'orders'; fixedTab?: boolean;
}) {
  const avatar = safeImage(user.avatarUrl);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ticketCursor, setTicketCursor] = useState<string | null>(null);
  const [orderCursor, setOrderCursor] = useState<string | null>(null);
  const [tab, setTab] = useState<'tickets' | 'orders'>(initialTab);
  const [qr, setQr] = useState<{ id: string; data: string } | null>(null);
  const [transfer, setTransfer] = useState<BankTransfer | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  function load() {
    setLoading(true); setError('');
    const fetchTickets = fixedTab && initialTab === 'orders' ? Promise.resolve() : api<Page<Ticket>>('tickets?limit=12', { session: true }).then((result) => {
      setTickets(result.items); setTicketCursor(result.nextCursor);
    });
    const fetchOrders = fixedTab && initialTab === 'tickets' ? Promise.resolve() : api<Page<Order>>('orders?limit=12', { session: true }).then((result) => {
      setOrders(result.items); setOrderCursor(result.nextCursor);
    });
    void Promise.allSettled([fetchTickets, fetchOrders]).then((results) => {
      const failure = results.find((result) => result.status === 'rejected');
      if (failure?.status === 'rejected') setError(errorText(failure.reason));
      setLoading(false);
    });
  }
  useEffect(load, []);

  function confirmed() {
    setTransfer(null); setMessage('Đã xác nhận thanh toán.'); if (!fixedTab) setTab('tickets'); load();
  }

  async function act(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await operation(); } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }

  async function more() {
    if (tab === 'tickets' && ticketCursor) {
      const next = await api<Page<Ticket>>('tickets?limit=12&cursor=' + encodeURIComponent(ticketCursor), { session: true });
      setTickets((current) => [...current, ...next.items]); setTicketCursor(next.nextCursor);
    } else if (orderCursor) {
      const next = await api<Page<Order>>('orders?limit=12&cursor=' + encodeURIComponent(orderCursor), { session: true });
      setOrders((current) => [...current, ...next.items]); setOrderCursor(next.nextCursor);
    }
  }

  return <>
    {logout && <div className="profile-line"><div className="profile-identity">
      {avatar && <img src={avatar} alt="" width={40} height={40} referrerPolicy="no-referrer" />}
      <div><strong>{user.fullName}</strong><span>{user.email}</span></div>
    </div>
      <button className="quiet-button" disabled={busy} onClick={logout}>Đăng xuất</button></div>}
    {!fixedTab && <div className="tabs account-tabs" aria-label="Quản lý vé và đơn"><button aria-pressed={tab === 'tickets'} onClick={() => setTab('tickets')}>Vé điện tử</button><button aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}>Đơn đặt vé</button></div>}
    {loading && <p className="empty" role="status">Đang tải…</p>}
    {message && <p className="form-alert" role="status">{message}</p>}
    {error && <p className="form-alert error" role="alert">{error} <button className="quiet-button" onClick={load}>Tải lại</button></p>}
    {tab === 'tickets' && !loading && !tickets.length && <p className="empty">Bạn chưa có vé điện tử.</p>}
    {tab === 'orders' && !loading && !orders.length && <p className="empty">Bạn chưa có đơn đặt vé.</p>}
    {tab === 'tickets' && tickets.map((ticket) => <article className="account-item" key={ticket.id}>
      <span className="account-item-label"><TicketIcon size={16} />{ticket.code} · {ticketStatus[ticket.status] ?? ticket.status}</span>
      <h3>{ticket.match.home} vs {ticket.match.away}</h3>
      <p>{kickoff(ticket.match)} · {ticket.match.stadium}</p>
      <p>{ticketLocation(ticket.location)}</p>
      {qr?.id === ticket.id && <img className="ticket-qr" src={qr.data} width={200} height={200} alt={'Mã QR vé ' + ticket.code} />}
      <div className="item-actions">
        <button className="quiet-button" disabled={busy} onClick={() => void act(async () => {
          if (qr?.id === ticket.id) { setQr(null); return; }
          const result = await api<{ qrDataUrl: string }>('tickets/' + ticket.id + '/qr', { session: true });
          if (!result.qrDataUrl.startsWith('data:image/png;base64,')) throw new Error('Invalid QR image');
          setQr({ id: ticket.id, data: result.qrDataUrl });
        })}><QrCode size={16} />{qr?.id === ticket.id ? 'Ẩn QR' : 'Mở QR'}</button>
        <button className="quiet-button" disabled={busy} onClick={() => void act(() => ticketPdf(ticket.id))}><Download size={16} />Tải PDF</button>
        <button className="quiet-button" disabled={busy} onClick={() => void act(async () => {
          await api('tickets/' + ticket.id + '/email', { method: 'POST', session: true });
          setMessage('Đã tiếp nhận yêu cầu gửi vé qua email.');
        })}><Mail size={16} />Gửi email</button>
      </div>
    </article>)}
    {tab === 'orders' && orders.map((order) => <article className="account-item" key={order.id}>
      <span className="account-item-label">{order.code} · {orderStatus[order.status] ?? order.status}</span>
      <h3>{money(order.totalAmount)}</h3>
      {order.status === 'PENDING_PAYMENT' && (!order.expiresAt || Date.parse(order.expiresAt) > Date.now()) && <div className="item-actions">
        <button className="quiet-button" disabled={busy} onClick={() => void act(async () => {
          const result = await payOrder(order);
          if (result.state === 'confirmed') confirmed();
          if (result.state === 'transfer') setTransfer(result.details);
        })}>{order.paymentProvider === 'PAYOS' ? 'Tiếp tục PayOS' : order.totalAmount === '0' ? 'Xác nhận đặt vé' : 'Thanh toán bằng QR'} <ArrowRight size={16} /></button>
        <button className="quiet-button" disabled={busy} onClick={() => void act(async () => {
          await api('orders/' + order.id, { method: 'DELETE', session: true });
          if (transfer?.orderId === order.id) setTransfer(null);
          setMessage('Đã hủy đơn đặt vé.'); load();
        })}>{transfer?.orderId === order.id ? 'Hủy đơn nếu chưa chuyển khoản' : 'Hủy đơn'}</button>
      </div>}
      {transfer?.orderId === order.id && <BankTransferPanel key={transfer.orderId} transfer={transfer} onConfirmed={confirmed} />}
    </article>)}
    {!loading && (tab === 'tickets' ? ticketCursor : orderCursor) && <button className="quiet-button" disabled={busy} onClick={() => void act(more)}>Tải thêm <ArrowRight size={16} /></button>}
  </>;
}

export function Account({ mode, changeMode, user, onClose, afterLogin }:
  { mode: AccountMode; changeMode: (value: AccountMode) => void; user: User | null;
    onClose: () => void; afterLogin: () => void }) {
  const queryClient = useQueryClient();
  const [special, setSpecial] = useState<'forgot' | 'resend' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const form: FormMode = special ?? (mode === 'tickets' && !user ? 'login' : mode);

  function go(next: FormMode) {
    setError(''); setMessage(''); setPassword('');
    if (next === 'forgot' || next === 'resend') setSpecial(next);
    else { setSpecial(null); changeMode(next); }
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await action(); }
    catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  }

  async function signIn(path: 'auth/login' | 'auth/google', body: object) {
    await queryClient.cancelQueries({ queryKey: currentUserQuery.queryKey });
    await api(path, { method: 'POST', body });
    const profile = await queryClient.fetchQuery({ ...currentUserQuery, staleTime: 0 });
    if (!profile) throw new ApiError('Không thể tải tài khoản. Vui lòng đăng nhập lại.', 401);
    setPassword(''); afterLogin();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      if (form === 'login') { await signIn('auth/login', { email, password }); return; }
      if (form === 'register') {
        await api('auth/register', { method: 'POST', body: { email, password, fullName: name } });
        go('login'); setMessage('Đã tạo tài khoản. Kiểm tra email để xác thực địa chỉ trước khi đăng nhập.'); return;
      }
      if (form === 'forgot' || form === 'resend') {
        await api(form === 'forgot' ? 'auth/forgot-password' : 'auth/resend-verification', { method: 'POST', body: { email } });
        go('login'); setMessage('Nếu địa chỉ email đủ điều kiện, bạn sẽ nhận được hướng dẫn.'); return;
      }
      if (form === 'reset' || form === 'verify') {
        const token = new URLSearchParams(window.location.search).get('token');
        if (!token) throw new ApiError('Liên kết thiếu mã xác thực.', 400);
        await api(form === 'reset' ? 'auth/reset-password' : 'auth/verify-email', {
          method: 'POST', body: form === 'reset' ? { token, password } : { token },
        });
        window.history.replaceState(null, '', '/');
        go('login'); setMessage(form === 'reset' ? 'Đã đổi mật khẩu. Bạn có thể đăng nhập.' : 'Email đã được xác thực. Bạn có thể đăng nhập.');
      }
    });
  }

  let content: ReactNode;
  if (form === 'tickets' && user) {
    content = <TicketList user={user} logout={() => void run(async () => {
      await queryClient.cancelQueries({ queryKey: currentUserQuery.queryKey });
      await api('auth/logout', { method: 'POST' });
      queryClient.setQueryData(currentUserQuery.queryKey, null);
      googleLogout();
      go('login');
    })} />;
  } else {
    const credentials = form === 'login' || form === 'register';
    const changing = form === 'register' || form === 'reset';
    content = <>
      <form className="account-form" onSubmit={(event) => void submit(event)}>
        {form === 'register' && <label className="field">Họ và tên<input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} maxLength={120} /></label>}
        {(credentials || form === 'forgot' || form === 'resend') && <label className="field">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
        {(credentials || form === 'reset') && <label className="field">Mật khẩu{form === 'reset' && ' mới'}
          <input type="password" autoComplete={changing ? 'new-password' : 'current-password'} required minLength={changing ? 12 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
          {changing && <small>Dùng ít nhất 12 ký tự.</small>}
        </label>}
        <button className="primary-button" disabled={busy}>{busy ? 'Đang xử lý…' : labels[form]} <ArrowRight size={17} /></button>
      </form>
      {credentials && <GoogleSignInButton disabled={busy}
        submit={(idToken) => void run(() => signIn('auth/google', { idToken }))} />}
      <div className="account-links">
        {form === 'login' ? <><button onClick={() => go('register')}>Tạo tài khoản</button><button onClick={() => go('forgot')}>Quên mật khẩu?</button><button onClick={() => go('resend')}>Gửi lại email xác thực</button></> :
          <button onClick={() => go('login')}>Về đăng nhập</button>}
      </div>
    </>;
  }
  const isAuth = form !== 'tickets';
  return <Modal title={labels[form]} onClose={onClose} wide={!isAuth}
    className={isAuth ? 'account-dialog' : undefined}
    subtitle={isAuth ? 'Vé bóng đá Thanh Hóa FC' : undefined}
    headerGraphic={isAuth && <div className="account-badge">
      <Image src="/teams/thanh-hoa-fc.webp" width={152} height={152} alt="Huy hiệu CLB Thanh Hóa FC" />
    </div>}>
    {error && <p className="form-alert error" role="alert">{error}</p>}
    {message && <p className="form-alert" role="status">{message}</p>}
    {content}
  </Modal>;
}
