'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Banknote, CalendarDays, CheckCircle2, Clock3, MapPin, Minus, Plus, QrCode, Ticket as TicketIcon, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, bookable, errorText, kickoff, matchLabel, money, payOrder } from '@/lib/ticketing';
import type { BankTransfer, BookingPrice, Hold, Match, Order, Quote, StadiumLayout, StadiumStand, TransferPreview, User } from '@/lib/ticketing';
import { Modal } from './modal';
import { Crest } from './team-crest';
import { StadiumPicker } from './stadium-picker';
import { BankTransferPanel } from './bank-transfer-panel';

function demoStand(code: string, position: string, zones: [string, string, number][]): StadiumStand {
  return { id: code, code, name: 'Khán đài ' + code, position,
    capacity: zones.reduce((sum, [, , capacity]) => sum + capacity, 0),
    sections: zones.map(([zone, price, capacity]) => ({
      id: zone, code: zone, name: null, capacity, available: capacity, homeAudience: true, prices: [{
        price, ticketType: zone === 'VIP' ? { id: 'vip', name: 'Hạng VIP', code: 'VIP' }
          : { id: 'standard', name: 'Phổ thông', code: 'STANDARD' },
      }],
    })),
  };
}

const demoStands = [
  demoStand('A', 'Nam', [['A1', '95000', 1000], ['A2', '95000', 1000], ['A3', '75000', 1000], ['A4', '75000', 1000], ['VIP', '180000', 1000]]),
  demoStand('B', 'Bắc', [['B', '60000', 3000]]),
  demoStand('C', 'Tây', [['C', '50000', 3000]]),
  demoStand('D', 'Đông', [['D', '50000', 3000]]),
];

export function Booking({ match, user, close, signIn, openTickets, active, counter = false }:
  { match: Match; user: User | null; close: () => void; signIn: () => void; openTickets: () => void; active: boolean; counter?: boolean }) {
  const [now, setNow] = useState(Date.now);
  const canChoose = bookable(match) || !!match.demo && match.saleStatus === 'OPEN';
  const query = useQuery({
    queryKey: ['zone-layout', match.id],
    enabled: !match.demo && match.status === 'PUBLISHED',
    queryFn: ({ signal }) => api<StadiumLayout>('match-seats/' + match.id + '/layout', { signal }),
    retry: false,
  });
  const layout = match.demo ? { ...match.stadium, layoutUrl: null, capacity: 14000, stands: demoStands, maxPerOrder: 6 } : query.data;
  const [price, setPrice] = useState<BookingPrice | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [hold, setHold] = useState<Hold | null>(null);
  const [promo, setPromo] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [transfer, setTransfer] = useState<BankTransfer | TransferPreview | null>(null);
  const [complete, setComplete] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState('');
  const [cashReceived, setCashReceived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const section = layout?.stands.find((stand) => stand.id === price?.standId)?.sections.find((section) => section.id === price?.id);
  const limit = Math.min(layout?.maxPerOrder ?? 6, section?.available ?? 0);
  const expiresAt = order?.expiresAt ?? hold?.expiresAt;
  const seconds = expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)) : 0;
  const remaining = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const quantityPanel = useRef<HTMLElement>(null);
  const paymentPanel = useRef<HTMLDivElement>(null);
  const hasExpired = Boolean(hold && !seconds && !complete);

  useEffect(() => {
    if (!expiresAt && !match.saleEndAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, match.saleEndAt]);
  useEffect(() => { if (transfer) paymentPanel.current?.scrollIntoView({ block: 'nearest' }); }, [transfer]);

  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError('');
    try { await action(); }
    catch (exception) { setError(errorText(exception)); }
    finally { setBusy(false); }
  }

  function choosePrice(option: BookingPrice) {
    if (hold || busy) return;
    if (price?.id !== option.id || price.ticketType.id !== option.ticketType.id) setQuantity(1);
    setPrice(option); setError(''); setTransfer(null);
    quantityPanel.current?.focus({ preventScroll: true });
    quantityPanel.current?.scrollIntoView({ block: 'nearest' });
  }

  function changeQuantity(value: number) {
    if (hold || busy || value < 1 || value > limit) return;
    setQuantity(value); setTransfer(null); setError('');
  }

  function payload(held: Hold, ticketPrice: BookingPrice) {
    return { holdId: held.id, ticketTypeId: ticketPrice.ticketType.id, ...(promo.trim() && { promotionCode: promo.trim() }),
      ...(counter && buyerEmail.trim() && { customerEmail: buyerEmail.trim() }) };
  }

  async function startHold() {
    if (!price || quantity > limit || !canChoose || match.demo) return;
    if (!user) { signIn(); return; }
    let held: Hold;
    try {
      held = await api<Hold>(counter ? 'seat-holds/counter' : 'seat-holds', { method: 'POST', session: true,
        body: { matchId: match.id, sectionId: price.id, ticketTypeId: price.ticketType.id, quantity },
      });
    } catch (exception) {
      void query.refetch();
      throw exception;
    }
    setNow(Date.now()); setHold(held);
    setQuote(await api<Quote>('orders/quote', { method: 'POST', body: payload(held, price), session: true }));
  }

  async function refreshQuote() {
    if (!hold || !price) return;
    const updated = await api<Quote>('orders/quote', { method: 'POST', body: payload(hold, price), session: true });
    setQuote(updated);
    if (updated.totalAmount !== quote?.totalAmount) setCashReceived(false);
  }

  async function checkout() {
    if (!hold || !price || (counter && !cashReceived)) return;
    const current = order ?? await api<Order>('orders', { method: 'POST', body: payload(hold, price), session: true });
    setNow(Date.now()); setOrder(current);
    if (counter) {
      if (!order && quote && current.totalAmount !== quote.totalAmount) {
        setCashReceived(false);
        throw new ApiError('Tổng tiền đã thay đổi. Hãy đối chiếu số tiền trước khi xác nhận.', 409);
      }
      await api('payments/orders/' + current.id + '/cash', { session: true, method: 'POST', body: { amount: current.totalAmount } });
      setComplete(true);
      return;
    }
    const payment = await payOrder(current);
    if (payment.state === 'confirmed') setComplete(true);
    if (payment.state === 'transfer') setTransfer(payment.details);
  }

  async function showPreview() {
    const result = await api<{ qrDataUrl: string }>('payments/transfer-preview');
    setTransfer({ ...result, amount: total.toString() });
  }

  async function resetSelection() {
    if (hold && seconds) {
      await api(order ? 'orders/' + order.id : 'seat-holds/' + hold.id, { method: 'DELETE', session: true });
    }
    setPrice(null); setQuantity(1); setHold(null); setOrder(null); setQuote(null); setPromo(''); setTransfer(null); setCashReceived(false);
    if (!match.demo) void query.refetch();
  }

  const subtotal = quote?.subtotal ?? BigInt(price?.price ?? '0') * BigInt(quantity);
  const total = order?.totalAmount ?? quote?.totalAmount ?? subtotal;

  return <Modal wide active={active} className="booking-dialog" title={counter ? 'Bán vé tại quầy' : canChoose ? 'Mua vé theo khu vực' : 'Chi tiết trận đấu'}
    subtitle={match.season.competition.name + ' · ' + match.season.name} onClose={() => { if (!busy) close(); }}>
    <div className="booking-match">
      <Crest home team={match.homeTeam} />
      <div><strong>{match.homeTeam.name} <span>vs</span> {match.awayTeam.name}</strong>
        <p><CalendarDays size={15} /> {kickoff(match)} <MapPin size={15} /> {match.stadium.name}</p></div>
      <Crest team={match.awayTeam} />
    </div>
    <p className="zone-admission-note"><TicketIcon size={17} /> Vé vào đúng khu vực ghi trên vé. Chỗ ngồi tự do theo thứ tự đến.</p>
    {match.demo && <p className="demo-notice">Sơ đồ và giá vé dùng để xem thử.</p>}
    {!canChoose && <div className="empty">{matchLabel(match)}{match.saleStartAt && <p>Lịch mở bán {kickoff({ kickoffAt: match.saleStartAt })}</p>}</div>}
    {query.isLoading && <p className="empty" role="status">Đang tải sơ đồ sân…</p>}
    {query.isError && <div className="form-alert error" role="alert">{errorText(query.error)} <button className="quiet-button" onClick={() => void query.refetch()}>Tải lại sơ đồ</button></div>}
    {layout && <StadiumPicker layout={layout} canChoose={canChoose} locked={!!hold || busy} selection={price} onChoose={choosePrice} />}
    <div className="booking-grid">
      <section className="booking-seats" aria-labelledby="zone-quantity-heading" tabIndex={-1} ref={quantityPanel}>
        <h3 id="zone-quantity-heading">Số lượng vé</h3>
        {price ? <>
          <p>{price.standName} · {price.name ?? 'Khu ' + price.code} · {price.ticketType.name}</p>
          <div className="zone-quantity">
            <button type="button" aria-label="Giảm số lượng vé" disabled={busy || !!hold || quantity <= 1} onClick={() => changeQuantity(quantity - 1)}><Minus size={17} /></button>
            <output aria-live="polite">{quantity} vé</output>
            <button type="button" aria-label="Tăng số lượng vé" disabled={busy || !!hold || quantity >= limit} onClick={() => changeQuantity(quantity + 1)}><Plus size={17} /></button>
          </div>
          {!hold && <p>{limit ? 'Tối đa ' + limit + ' vé ở khu này mỗi đơn.' : 'Khu này hiện đã hết vé.'}</p>}
        </> : <p>Chọn khu vực trên sơ đồ hoặc danh sách vé.</p>}
      </section>
      <aside className="booking-summary">
        <h3><TicketIcon size={19} /> Vé đã chọn</h3>
        {price ? <ul className="selected-tickets"><li>
          <span><strong>{price.code} · {quantity} vé</strong><small>{price.standName} · {price.ticketType.name}</small></span>
          <span>{money(price.price)} / vé</span>
          {!hold && <button type="button" disabled={busy} className="remove-ticket" aria-label="Bỏ khu vực đã chọn" onClick={() => void act(resetSelection)}><X size={16} /></button>}
        </li></ul> : <p>Chưa có vé.</p>}
        {!!hold && !complete && <p className="hold-timer" aria-live={seconds ? 'off' : 'polite'}><Clock3 size={16} /> {seconds ? 'Còn ' + remaining : 'Đã hết thời gian giữ vé'}</p>}
        {hold && !order && seconds > 0 && <form className="promo-form" onSubmit={(event) => { event.preventDefault(); void act(refreshQuote); }}>
          <label className="field">Mã khuyến mãi<input value={promo} onChange={(event) => { setPromo(event.target.value); setQuote(null); setCashReceived(false); }} maxLength={32} /></label>
          <button className="quiet-button" disabled={busy}>Tính lại giá</button>
        </form>}
        {quote && quote.discount !== '0' && <>
          <p className="booking-amount"><span>Tiền vé</span><strong>{money(subtotal)}</strong></p>
          <p className="booking-amount"><span>Giảm giá</span><strong>−{money(quote.discount)}</strong></p>
        </>}
        <div className="total" aria-live="polite"><span>Tổng tiền</span><strong>{money(total)}</strong></div>
        {error && <p className="form-alert error" role="alert">{error}</p>}
        {complete ? <>
          <p className="success-line"><CheckCircle2 size={18} /> Đã xác nhận thanh toán.</p>
          <button className="primary-button" onClick={openTickets}>{counter ? 'Vé tại quầy' : 'Xem vé của tôi'} <ArrowRight size={17} /></button>
        </> : hasExpired ? <button className="quiet-button" onClick={() => void act(resetSelection)}>Chọn lại vé</button> :
        transfer ? <div ref={paymentPanel}>
          <BankTransferPanel transfer={transfer} onConfirmed={() => setComplete(true)} />
          {'orderId' in transfer && <button className="quiet-button transfer-cancel" disabled={busy || !seconds} onClick={() => void act(resetSelection)}>Hủy đơn nếu chưa chuyển khoản</button>}
        </div> : match.demo ? <button className="primary-button" disabled={busy || !price || !canChoose}
          onClick={() => void act(showPreview)}><QrCode size={17} /> Xem thử mã QR</button> :
        hold ? <>
          {counter && <div className="ws-cash">
            <label className="field">Email nhận vé (tùy chọn)<input type="email" value={buyerEmail} disabled={!!order || busy}
              onChange={(event) => setBuyerEmail(event.target.value)} maxLength={254} /></label>
            <label className="ws-check-label"><input type="checkbox" checked={cashReceived} disabled={busy}
              onChange={(event) => setCashReceived(event.target.checked)} /> Đã thu đủ {money(total)}</label>
          </div>}
          <button className="primary-button" disabled={busy || !seconds || (!quote && !order) || (counter && !cashReceived)}
            onClick={() => void act(checkout)}>{busy ? 'Đang xử lý…' : counter ? 'Xác nhận và phát hành vé' : total.toString() === '0' ? 'Xác nhận đặt vé' : 'Thanh toán bằng QR'}
            {counter ? <Banknote size={17} /> : <QrCode size={17} />}</button>
          <button className="quiet-button" disabled={busy} onClick={() => void act(resetSelection)}>{order ? 'Hủy đơn đặt vé' : 'Bỏ giữ vé'}</button>
        </> : <button className="primary-button" disabled={busy || !price || quantity > limit || !canChoose}
          onClick={() => void act(startHold)}>{busy ? 'Đang giữ vé…' : user ? 'Giữ vé' : 'Đăng nhập để giữ vé'} <ArrowRight size={17} /></button>}
      </aside>
    </div>
  </Modal>;
}
