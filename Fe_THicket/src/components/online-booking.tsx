'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, MapPin, Minus, Plus, QrCode, ShoppingCart, Tag, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError, bookable, errorText, kickoff, matchLabel, money } from '@/lib/ticketing';
import type { BankTransfer, BookingPrice, Match, Order, Quote, StadiumLayout, User } from '@/lib/ticketing';
import { cartClock, cartCount, cartLineKey, useCartSeconds } from '@/lib/ticket-cart';
import type { CartHold, CartLine, TicketCart } from '@/lib/ticket-cart';
import { BankTransferPanel } from './bank-transfer-panel';
import { Modal } from './modal';
import { StadiumPicker } from './stadium-picker';
import { Crest } from './team-crest';

export type BookingView = 'map' | 'cart' | 'checkout';
type CartResult = { cart: CartHold | null };

export function OnlineBooking({ match, user, active, initialView, cart, onCart, close, signIn, openTickets }: {
  match: Match; user: User | null; active: boolean; initialView: BookingView; cart: TicketCart | null;
  onCart: (cart: TicketCart | null) => void; close: () => void; signIn: () => void; openTickets: () => void;
}) {
  const cache = useQueryClient();
  const [view, setView] = useState(initialView);
  const viewPanel = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const queued = useRef<BookingPrice>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [promo, setPromo] = useState('');
  const [pricing, setPricing] = useState<{ id: string; version: number; code: string; quote: Quote }>();
  const [transfer, setTransfer] = useState<BankTransfer>();
  const [complete, setComplete] = useState(false);
  const [invoice, setInvoice] = useState(false);
  useEffect(() => {
    const dialog = viewPanel.current?.closest('dialog');
    if (dialog) dialog.scrollTop = 0;
  }, [view]);
  const layout = useQuery({ queryKey: ['zone-layout', match.id], enabled: match.status === 'PUBLISHED',
    queryFn: ({ signal }) => api<StadiumLayout>('match-seats/' + match.id + '/layout', { signal }), retry: false });
  const cartPath = 'seat-holds/cart/' + match.id;
  const cartKey = ['online-ticket-cart', user?.id, match.id] as const;
  const reservation = useQuery({ queryKey: cartKey, enabled: !!user,
    queryFn: ({ signal }) => api<CartResult>(cartPath, { session: true, signal }), retry: false, refetchOnWindowFocus: false });
  const localHold = cart?.match.id === match.id ? cart.hold : null;
  const hold = reservation.data?.cart ?? (localHold?.orderId || !reservation.isSuccess ? localHold : null);
  const order = useQuery({ queryKey: ['online-ticket-order', hold?.orderId], enabled: !!hold?.orderId,
    queryFn: ({ signal }) => api<Order>('orders/' + hold!.orderId, { session: true, signal }), retry: false });
  const seconds = useCartSeconds(hold?.expiresAt);
  const count = cartCount(hold ?? undefined);
  const canAdd = bookable(match) && !hold?.orderId && (!hold || seconds > 0);
  const confirmed = complete || order.data?.status === 'CONFIRMED';
  const expired = !!hold && (!seconds || ['EXPIRED', 'CANCELLED'].includes(order.data?.status ?? '')) && !confirmed;
  const quote = pricing && pricing.id === hold?.id && pricing.version === hold.version && pricing.code === promo.trim().toUpperCase()
    ? pricing.quote : undefined;
  const options = new Map<string, BookingPrice>((layout.data?.stands ?? []).flatMap((stand) => stand.sections.flatMap(({ prices, ...section }) =>
    prices.map((rate) => [`${section.id}/${rate.ticketType.id}`,
      { ...section, ...rate, standId: stand.id, standName: stand.name ?? stand.code }] as const))));
  const quantities = new Map((hold?.lines ?? []).map((line) => [cartLineKey(line), line.quantity]));
  const limit = layout.data?.maxPerOrder ?? 6;
  const estimatedTotal = (hold?.lines ?? []).reduce((sum, line) =>
    sum + BigInt(options.get(cartLineKey(line))?.price ?? '0') * BigInt(line.quantity), 0n);
  const total = order.data?.totalAmount ?? quote?.totalAmount ?? estimatedTotal;

  useEffect(() => {
    const serverHold = reservation.data?.cart;
    if (serverHold && serverHold !== localHold) onCart({ match, hold: serverHold });
    else if (reservation.isSuccess && !serverHold && localHold && !localHold.orderId) onCart(null);
  }, [reservation.data, reservation.isSuccess, localHold, match, onCart]);

  function save(next: CartHold | null) {
    cache.setQueryData<CartResult>(cartKey, { cart: next });
    if (next) onCart({ match, hold: next });
    else if (localHold || cart?.match.id === match.id) onCart(null);
  }

  async function act(operation: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await operation(); }
    catch (exception) { setError(errorText(exception)); }
    finally { working.current = false; setBusy(false); }
  }

  async function updateLines(lines: CartLine[]) {
    try {
      if (!lines.length) {
        if (hold) await api('seat-holds/' + hold.id, { method: 'DELETE', session: true });
        save(null);
        return;
      }
      const next = await api<CartHold>(cartPath, { method: 'PUT', session: true,
        body: { ...(hold && { holdId: hold.id, version: hold.version }), lines } });
      save(next);
    } catch (exception) {
      if (exception instanceof ApiError && exception.status === 409) await reservation.refetch();
      throw exception;
    } finally { void cache.invalidateQueries({ queryKey: ['zone-layout', match.id] }); }
  }

  function addTicket(option: BookingPrice) {
    if (!user) { queued.current = option; signIn(); return; }
    void act(async () => {
      if (cart && cart.match.id !== match.id && Date.parse(cart.hold.expiresAt) > Date.now()) {
        throw new ApiError('Giỏ đang giữ vé cho trận khác. Bạn có thể hoàn tất hoặc xóa giỏ đó trước.', 409);
      }
      if (count >= limit) throw new ApiError(`Mỗi đơn tối đa ${limit} vé.`, 400);
      if (!canAdd) return;
      const lines = hold?.lines ?? [];
      const key = `${option.id}/${option.ticketType.id}`;
      const previous = lines.find((line) => cartLineKey(line) === key);
      await updateLines(previous ? lines.map((line) => line === previous ? { ...line, quantity: line.quantity + 1 } : line)
        : [...lines, { sectionId: option.id, ticketTypeId: option.ticketType.id, quantity: 1 }]);
      setNotice(`Đã thêm vé khu ${option.code} vào giỏ.`);
    });
  }

  useEffect(() => {
    if (!active || !user || !queued.current || reservation.isFetching) return;
    const option = queued.current;
    queued.current = null;
    addTicket(option);
  });

  function setQuantity(key: string, quantity: number) {
    if (!hold || hold.orderId || expired) return;
    void act(async () => {
      await updateLines(hold.lines.flatMap((line) => cartLineKey(line) !== key ? [line] : quantity ? [{ ...line, quantity }] : []));
    });
  }

  async function quoteCart() {
    if (!hold) return;
    const code = promo.trim().toUpperCase();
    const result = await api<Quote>('orders/quote', { method: 'POST', session: true,
      body: { holdId: hold.id, cartVersion: hold.version, ...(code && { promotionCode: code }) } });
    setPricing({ id: hold.id, version: hold.version, code, quote: result });
    return result;
  }

  function finish() {
    setComplete(true);
    save(null);
  }

  function advance() {
    void act(async () => {
      if (!hold?.orderId) await quoteCart();
      setView('checkout');
    });
  }

  function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hold || expired) return;
    const fields = new FormData(event.currentTarget);
    const text = (key: string) => String(fields.get(key) ?? '').trim();
    void act(async () => {
      let current = order.data;
      if (!current && hold.orderId) current = await api<Order>('orders/' + hold.orderId, { session: true });
      if (!current) {
        const amount = quote ?? await quoteCart();
        if (!amount) return;
        const code = promo.trim().toUpperCase();
        current = await api<Order>('orders', { method: 'POST', session: true, body: {
          holdId: hold.id, cartVersion: hold.version, expectedTotal: amount.totalAmount, ...(code && { promotionCode: code }),
          customerEmail: text('customerEmail'), customerPhone: text('customerPhone'), customerName: text('customerName'),
          ...(invoice && { invoiceDetails: { legalName: text('legalName'), taxCode: text('taxCode'), address: text('address'),
            ...(text('invoiceEmail') && { email: text('invoiceEmail') }) } }),
        } }).catch(async (exception) => {
          if (exception instanceof ApiError && exception.status === 409) {
            setPricing(undefined);
            await reservation.refetch();
          }
          throw exception;
        });
        cache.setQueryData(['online-ticket-order', current.id], current);
        save({ ...hold, orderId: current.id });
      }
      if (current.status === 'CONFIRMED') { finish(); return; }
      const path = 'payments/orders/' + current.id;
      if (current.totalAmount === '0') {
        await api(path + '/free', { method: 'POST', session: true });
        finish();
      } else {
        const details = await api<BankTransfer>(path + '/transfer', { method: 'POST', session: true });
        setTransfer(details);
      }
    });
  }

  function clearCart() {
    void act(async () => {
      if (!hold) return;
      await api((hold.orderId ? 'orders/' + hold.orderId : 'seat-holds/' + hold.id), { method: 'DELETE', session: true });
      save(null); setTransfer(undefined); setPricing(undefined); setPromo(''); setView('cart');
      void cache.invalidateQueries({ queryKey: ['zone-layout', match.id] });
    });
  }

  const ticketRows = <ul className="cart-lines">{hold?.lines.map((line) => {
    const key = cartLineKey(line);
    const option = options.get(key);
    return <li className="cart-line" key={key}>
      <Crest team={match.homeTeam} home />
      <div><strong>{option ? option.name || 'Khu ' + option.code : 'Khu vực đã chọn'}</strong>
        <small>{option ? option.standName + ' · ' + option.ticketType.name : 'Đang đối chiếu thông tin vé'}</small>
        {view === 'cart' && !hold.orderId && <div className="zone-quantity">
          <button type="button" aria-label={'Giảm số lượng khu ' + (option?.code ?? '')} disabled={busy || expired || line.quantity <= 1}
            onClick={() => setQuantity(key, line.quantity - 1)}><Minus size={16} /></button>
          <output>{line.quantity}</output>
          <button type="button" aria-label={'Tăng số lượng khu ' + (option?.code ?? '')} disabled={busy || expired || count >= limit || !option?.available}
            onClick={() => setQuantity(key, line.quantity + 1)}><Plus size={16} /></button>
        </div>}
      </div>
      <div className="cart-line-price">{option && <b>{money(BigInt(option.price) * BigInt(line.quantity))}</b>}
        <small>{option ? `${line.quantity} × ${money(option.price)}` : `${line.quantity} vé`}</small></div>
      {view === 'cart' && !hold.orderId && <button type="button" className="account-icon cart-remove"
        aria-label={'Xóa vé khu ' + (option?.code ?? '')} disabled={busy || expired} onClick={() => setQuantity(key, 0)}><Trash2 size={17} /></button>}
    </li>;
  })}</ul>;

  const priceSummary = <div className="cart-totals">
    {quote && quote.discount !== '0' && <><p><span>Tiền vé</span><b>{money(quote.subtotal)}</b></p>
      <p><span>Giảm giá</span><b>−{money(quote.discount)}</b></p></>}
    <p className="cart-grand-total"><span>Tổng tiền</span><strong>{money(total)}</strong></p>
  </div>;

  return <Modal wide active={active} className="booking-dialog online-booking" title={view === 'map' ? 'Chọn vé theo khu vực' : view === 'cart' ? 'Giỏ hàng' : 'Thanh toán vé'}
    subtitle={match.homeTeam.name + ' – ' + match.awayTeam.name} onClose={() => { if (!busy) close(); }}>
    <div className="cart-toolbar">
      {view === 'map' ? <div className="cart-match-meta"><span><CalendarDays size={16} /> {kickoff(match)}</span><span><MapPin size={16} /> {match.stadium.name}</span></div>
        : <button type="button" className="quiet-button" disabled={busy} onClick={() => { setError(''); setView(view === 'checkout' ? 'cart' : 'map'); }}>
          <ArrowLeft size={16} /> {view === 'checkout' ? 'Về giỏ hàng' : 'Chọn thêm vé'}</button>}
      {view === 'map' ? <button type="button" className="cart-button" onClick={() => { setError(''); setView('cart'); }}>
        <ShoppingCart size={18} /> Giỏ hàng <b>{expired ? 0 : count}</b>{!!seconds && !confirmed && <time>{cartClock(seconds)}</time>}
      </button> : !!seconds && !confirmed && <span className="cart-countdown"><Clock3 size={16} /> Còn <time>{cartClock(seconds)}</time></span>}
    </div>
    {error && <p className="form-alert error cart-message" role="alert">{error}</p>}
    {notice && <p className="cart-message" role="status">{notice}</p>}
    <div className="booking-view" data-view={view} ref={viewPanel} key={view}>
    {view === 'map' && <>
      {!canAdd && <p className="cart-state" role="status">{!bookable(match) ? matchLabel(match) : hold?.orderId
        ? 'Giỏ hàng đã tạo đơn. Mở giỏ hàng để xem đơn và thanh toán.' : 'Giỏ vé đã hết hạn. Mở lại trận để cập nhật giỏ hàng.'}</p>}
      {layout.isPending && match.status === 'PUBLISHED' && <p className="empty">Đang tải sơ đồ sân…</p>}
      {layout.isError && <p className="form-alert error">{errorText(layout.error)}</p>}
      {layout.data && <StadiumPicker layout={layout.data} canChoose={canAdd} locked={busy || reservation.isFetching} selection={null}
        onChoose={addTicket} homeTeam={match.homeTeam} cartQuantities={quantities} />}
    </>}
    {view !== 'map' && (confirmed ? <div className="cart-empty"><CheckCircle2 size={30} /><h3>Thanh toán thành công</h3>
      <button className="primary-button" onClick={openTickets}>Xem vé của tôi <ArrowRight size={17} /></button></div>
      : expired || !hold ? <div className="cart-empty"><ShoppingCart size={30} /><h3>{expired ? 'Giỏ vé đã hết hạn' : 'Giỏ hàng chưa có vé'}</h3>
        {expired && <p>Vé đã được trả về kho. Nếu đã chuyển tiền, hãy liên hệ hỗ trợ và cung cấp mã đơn {order.data?.code}.</p>}
        <button className="primary-button" onClick={() => { if (expired) { save(null); setTransfer(undefined); } setView('map'); }}>Chọn vé <ArrowRight size={17} /></button></div>
      : view === 'cart' ? <div className="cart-columns">
        <section className="cart-card"><header><h3>Vé đang giữ <small>{count} vé</small></h3>
          {!hold.orderId && <button type="button" className="quiet-button" disabled={busy} onClick={clearCart}><Trash2 size={16} /> Xóa tất cả</button>}</header>
          {ticketRows}
        </section>
        <aside className="cart-card cart-payment"><h3>Tóm tắt giỏ vé</h3>
          {!hold.orderId && <form className="cart-promo" onSubmit={(event) => { event.preventDefault(); void act(async () => { await quoteCart(); }); }}>
            <label className="field">Mã khuyến mãi<span><Tag size={15} /><input value={promo} onChange={(e) => setPromo(e.target.value)} maxLength={32} placeholder="Nhập mã" /></span></label>
            <button className="quiet-button" disabled={busy}>Áp dụng</button>
          </form>}
          {priceSummary}<button type="button" className="primary-button" disabled={busy} onClick={advance}>
            {busy ? 'Đang xử lý…' : 'Thanh toán'} <ArrowRight size={17} /></button>
        </aside>
      </div> : <form className="cart-columns" onSubmit={pay}>
        <div className="cart-checkout-fields">
          {!hold.orderId && <>
            <section className="cart-card"><h3>Thông tin người đặt hàng</h3><div className="cart-field-grid">
              <label className="field">Email nhận vé <input name="customerEmail" type="email" required maxLength={254} defaultValue={user?.email} /></label>
              <label className="field">Số điện thoại <input name="customerPhone" type="tel" required minLength={8} maxLength={25} defaultValue={user?.phone ?? ''} placeholder="+84" /></label>
              <label className="field">Họ và tên <input name="customerName" maxLength={120} defaultValue={user?.fullName} /></label>
            </div></section>
            <section className="cart-card"><label className="ws-check-label cart-invoice-toggle">
              <input type="checkbox" checked={invoice} onChange={(e) => setInvoice(e.target.checked)} /> Thông tin hóa đơn (tùy chọn)
            </label>{invoice && <div className="cart-field-grid">
              <label className="field">Tên đơn vị <input name="legalName" required maxLength={180} /></label>
              <label className="field">Mã số thuế <input name="taxCode" inputMode="numeric" required pattern="[0-9]{10}(-[0-9]{3})?" /></label>
              <label className="field">Địa chỉ hóa đơn <input name="address" required maxLength={300} /></label>
              <label className="field">Email nhận hóa đơn <input name="invoiceEmail" type="email" maxLength={254} /></label>
            </div>}</section>
          </>}
          <section className="cart-card"><h3>Các vé đã đặt</h3>{ticketRows}</section>
        </div>
        <aside className="cart-card cart-payment"><h3>Phương thức thanh toán</h3>{priceSummary}
          {transfer ? <BankTransferPanel transfer={transfer} onConfirmed={finish} /> :
            <button className="cart-qr-option" type="submit" disabled={busy || order.isFetching}>
              <QrCode size={23} /><span><strong>{busy ? 'Đang xử lý…' : String(total) === '0' ? 'Xác nhận vé miễn phí' : 'Thanh toán bằng mã QR'}</strong>
                <small>{String(total) === '0' ? 'Tổng tiền sau giảm giá bằng 0' : 'Chuyển khoản VietQR · TPBank'}</small></span><ArrowRight size={17} />
            </button>}
          {hold.orderId && <button className="quiet-button" type="button" disabled={busy} onClick={clearCart}>Hủy đơn nếu chưa chuyển khoản</button>}
        </aside>
      </form>)}
    </div>
  </Modal>;
}
