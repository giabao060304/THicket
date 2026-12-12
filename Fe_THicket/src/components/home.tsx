'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChevronRight,
  Clock3, Menu, MapPin, QrCode, ShieldCheck, ShoppingCart, Ticket as TicketIcon, UserRound, X, Zap,
} from 'lucide-react';
import { api, bookable, kickoff, matchLabel, sampleMatches, safeImage, viDate, viTime } from '@/lib/ticketing';
import type { Match, News, Page, StadiumLayout } from '@/lib/ticketing';
import { currentUserQuery } from '@/lib/session';
import { accessQuery } from '@/lib/access';
import { cartClock, cartCount, useCartSeconds } from '@/lib/ticket-cart';
import { splitArticle } from '@/lib/article-layout';
import type { CartHold, TicketCart } from '@/lib/ticket-cart';
import { Booking } from './booking';
import { OnlineBooking } from './online-booking';
import type { BookingView } from './online-booking';
import { Account } from './account';
import { Modal } from './modal';
import { SiteFooter } from './site-footer';
import { Crest } from './team-crest';
import { StadiumPicker } from './stadium-picker';

const navigation = [
  { name: 'Trang chủ', href: '#trang-chu' },
  { name: 'Lịch thi đấu', href: '#lich-thi-dau' },
  { name: 'Sơ đồ sân', href: '#so-do-san' },
  { name: 'Hướng dẫn', href: '#huong-dan' },
  { name: 'Tin tức', href: '#tin-tuc' },
];

const steps = [
  { Icon: CalendarDays, title: 'Chọn trận đấu', text: 'Xem lịch thi đấu và chọn trận bạn muốn cổ vũ.' },
  { Icon: TicketIcon, title: 'Chọn khu vực', text: 'Chọn khu, số lượng vé và thanh toán đơn đặt vé.' },
  { Icon: QrCode, title: 'Quét mã vào sân', text: 'Mở vé điện tử và xuất trình mã QR tại cổng.' },
];

function Brand() {
  return <a href="#trang-chu" className="brand" aria-label="THicket, trang chủ">
    <Image className="brand-mark" src="/teams/thanh-hoa-fc.webp" width={41} height={41} alt="CLB Thanh Hóa FC" />
    <span>THicket<span className="brand-dot">.</span><small>VÉ BÓNG ĐÁ THANH HÓA</small></span>
  </a>;
}

function HeaderCart({ hold, onClick }: { hold?: CartHold; onClick: () => void }) {
  const remaining = useCartSeconds(hold?.expiresAt);
  const count = remaining ? cartCount(hold) : 0;
  return <button type="button" className="cart-button header-cart" onClick={onClick} aria-label={`Giỏ hàng, ${count} vé`}>
    <ShoppingCart size={19} aria-hidden="true" /><b>{count}</b>
    {!!remaining && <time>{cartClock(remaining)}</time>}
  </button>;
}

function Fixture({ match, choose }: { match: Match; choose: (match: Match) => void }) {
  const live = bookable(match);
  const date = new Date(match.kickoffAt);
  return <article className="fixture-card group">
    <span className="fixture-sale-status">{matchLabel(match)}</span>
    <div className="fixture-top">
      <span title={match.season.competition.name}>{match.season.competition.name}</span>
    </div>
    <div className="fixture-teams">
      <div><Crest team={match.homeTeam} home /><strong>{match.homeTeam.shortName ?? match.homeTeam.name}</strong></div>
      <span className="versus">VS</span>
      <div><Crest team={match.awayTeam} /><strong>{match.awayTeam.shortName ?? match.awayTeam.name}</strong></div>
    </div>
    <div className="fixture-meta"><span><CalendarDays />{viDate.format(date)}</span><span><Clock3 />{viTime.format(date)}</span></div>
    <div className="fixture-end"><span><MapPin />{match.stadium.name}</span>
      <button type="button" onClick={() => choose(match)} className={live ? 'card-action card-primary' : 'card-action'}>{live ? 'Chọn vé' : 'Chi tiết'}<ArrowUpRight size={15} /></button>
    </div>
  </article>;
}

function NewsBoard() {
  const [news, setNews] = useState<News[]>([]);
  const [article, setArticle] = useState<News | null>(null);
  const [load, setLoad] = useState<'loading' | 'done' | 'error'>('loading');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function refresh() {
    setLoad('loading');
    api<Page<News>>('news?limit=6').then((data) => { setNews(data.items); setLoad('done'); }).catch(() => setLoad('error'));
  }
  useEffect(refresh, []);
  async function read(item: News) {
    setArticle(item); setBusy(true); setError('');
    try { setArticle(await api<News>('news/' + item.slug)); }
    catch { setError('Không thể tải bài viết. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  }
  return <>
    <section id="tin-tuc" className="shell news-section">
      <div className="section-head"><div><p className="eyebrow"><span /> CLB THANH HÓA</p><h2>Tin tức</h2></div></div>
      {load === 'loading' && <p role="status" className="empty">Đang tải tin tức…</p>}
      {load === 'error' && <div className="empty flex flex-wrap items-center justify-between gap-3">Chưa kết nối được với nguồn tin.<button className="quiet-button" onClick={refresh}>Thử lại <ArrowRight size={16} /></button></div>}
      {load === 'done' && !news.length && <p className="empty">Chưa có bài viết được công bố.</p>}
      {news.length > 0 && <div className="fixture-grid">{news.map((item) => <article className="news-card" key={item.id}>
        {safeImage(item.imageUrl) && <img src={safeImage(item.imageUrl)!} alt="" loading="lazy" />}
        <div>{item.publishedAt && <small>{viDate.format(new Date(item.publishedAt))}</small>}
          <h3>{item.title}</h3>{item.summary && <p>{item.summary}</p>}
          <button className="quiet-button" onClick={() => void read(item)}>Đọc bài viết <ArrowUpRight size={16} /></button>
        </div>
      </article>)}</div>}
    </section>
    {article && <Modal title={article.title} wide onClose={() => setArticle(null)}>
      {busy ? <p role="status">Đang tải bài viết…</p> : error ? <p role="alert">{error}</p> : <div className="article-body">
        {safeImage(article.imageUrl) && <figure><img src={safeImage(article.imageUrl)!} alt="Ảnh bìa bài viết" /></figure>}
        {splitArticle(article.body ?? '', article.inlineImages).map(({ text, image }, index) => <div key={image?.id ?? index}>
          {text.trim().split(/\n\s*\n/).filter(Boolean).map((paragraph, number) => <p key={number}>{paragraph}</p>)}
          {image && <figure><img src={'/api/media/' + image.id} alt={image.caption || 'Ảnh minh họa trong bài viết'} loading="lazy" />
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>}
        </div>)}
      </div>}
    </Modal>}
  </>;
}

export function Home() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [load, setLoad] = useState<'loading' | 'live' | 'demo' | 'error'>('loading');
  const [filter, setFilter] = useState<'all' | 'open'>('all');
  const [selection, setSelection] = useState<Match | null>(null);
  const [bookingView, setBookingView] = useState<BookingView>('map');
  const [emptyCart, setEmptyCart] = useState(false);
  const [account, setAccount] = useState<'login' | 'register' | 'tickets' | 'verify' | 'reset' | null>(null);
  const { data: user = null } = useQuery(currentUserQuery);
  const cartKey = user ? `thicket-cart:${user.id}` : null;
  const [storedCart, setStoredCart] = useState<{ key: string; value: TicketCart } | null>(null);
  const cart = cartKey && storedCart?.key === cartKey ? storedCart.value : null;
  const updateCart = useCallback((value: TicketCart | null) => {
    if (!cartKey) return;
    setStoredCart(value ? { key: cartKey, value } : null);
    try {
      if (value) window.sessionStorage.setItem(cartKey, JSON.stringify(value));
      else window.sessionStorage.removeItem(cartKey);
    } catch { /* Storage may be unavailable in private browsing. */ }
  }, [cartKey]);
  useEffect(() => {
    if (!cartKey) return;
    try {
      const raw = window.sessionStorage.getItem(cartKey);
      if (raw) setStoredCart({ key: cartKey, value: JSON.parse(raw) as TicketCart });
    } catch { /* Ignore invalid or unavailable browser storage. */ }
  }, [cartKey]);
  const { data: access } = useQuery(accessQuery(user?.id));
  const venue = useQuery({
    queryKey: ['home-venue-layout'],
    queryFn: ({ signal }) => api<StadiumLayout>('match-seats/venue-layout', { signal }),
    staleTime: 60_000, retry: false,
  });
  const [mobile, setMobile] = useState(false);
  const [section, setSection] = useState('#trang-chu');
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);

  function loadFixtures() {
    setLoad('loading'); setMoreError(false);
    const demoEnabled = process.env.NEXT_PUBLIC_ENABLE_DEMO === 'true';
    api<Page<Match>>('matches?limit=12').then((page) => {
      const showDemo = demoEnabled && page.items.length === 0;
      setMatches(showDemo ? sampleMatches : page.items);
      setCursor(page.nextCursor);
      setLoad(showDemo ? 'demo' : 'live');
    }).catch(() => {
      setMatches(demoEnabled ? sampleMatches : []);
      setCursor(null);
      setLoad(demoEnabled ? 'demo' : 'error');
    });
  }
  useEffect(() => {
    loadFixtures();
    const hash = () => {
      const value = window.location.hash;
      if (value === '#ve-cua-toi') setAccount('tickets');
      else if (navigation.some((link) => link.href === value)) setSection(value);
    };
    hash();
    window.addEventListener('hashchange', hash);
    const query = new URLSearchParams(window.location.search);
    const path = window.location.pathname;
    if (query.has('token') && path === '/verify-email') setAccount('verify');
    else if (query.has('token') && path === '/reset-password') setAccount('reset');
    else if (path === '/payment' || query.has('orderCode')) setAccount('tickets');
    return () => window.removeEventListener('hashchange', hash);
  }, []);

  async function more() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true); setMoreError(false);
    try {
      const page = await api<Page<Match>>('matches?limit=12&cursor=' + encodeURIComponent(cursor));
      setMatches((previous) => [...previous, ...page.items]);
      setCursor(page.nextCursor);
    } catch { setMoreError(true); }
    finally { setLoadingMore(false); }
  }

  const upcoming = matches.slice().sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt));
  const next = upcoming.find(bookable) ?? upcoming.find((match) => Date.parse(match.kickoffAt) > Date.now());
  const visible = filter === 'open' ? upcoming.filter(bookable) : upcoming;
  const showTickets = () => setAccount(user ? 'tickets' : 'login');
  const chooseMatch = (match: Match) => { setBookingView('map'); setSelection(match); };
  const showCart = () => {
    if (!cart) { setEmptyCart(true); return; }
    setBookingView('cart');
    setSelection(cart.match);
  };

  return <>
    <a className="skip-link" href="#lich-thi-dau">Đến lịch thi đấu</a>
    <header className="site-header">
      <div className="shell header-inner">
        <Brand />
        <nav className={mobile ? 'nav-links mobile-open' : 'nav-links'} aria-label="Điều hướng chính" id="site-navigation">
          {navigation.map((link) => <a key={link.href} href={link.href} aria-current={section === link.href ? 'location' : undefined} onClick={() => { setSection(link.href); setMobile(false); }}>{link.name}</a>)}
        </nav>
        <div className="header-actions">
          {!!access?.permissions.length && <Link className="account-icon" href="/admin" aria-label="Khu điều hành" title="Khu điều hành"><ShieldCheck size={20} /></Link>}
          {user ? <Link className="account-icon" href="/tai-khoan" aria-label={'Tài khoản ' + user.fullName}><UserRound size={20} /></Link> :
            <button className="account-icon" aria-label="Đăng nhập" onClick={showTickets}><UserRound size={20} /></button>}
          <button className="header-ticket" onClick={showTickets}><TicketIcon size={17} />Vé của tôi</button>
          <HeaderCart hold={cart?.hold} onClick={showCart} />
          <button className="menu-toggle" aria-label={mobile ? 'Đóng menu' : 'Mở menu'} aria-controls="site-navigation" aria-expanded={mobile} onClick={() => setMobile(!mobile)}>{mobile ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
    </header>
    <main>
      <section id="trang-chu" className="hero" aria-labelledby="hero-title">
        <div className="hero-media">
          <Image src="/teams/thanh-hoa-cup-2023.jpg" alt="CLB Đông Á Thanh Hóa nâng Cúp Quốc gia 2023" fill priority sizes="(max-width: 680px) 100vw, 68vw" className="hero-photo" />
        </div>
        <div className="hero-shade" />
        <div className="shell hero-content">
          <p className="hero-kicker"><span />VÉ SÂN NHÀ · THANH HÓA FC</p>
          <h1 id="hero-title">Sắc vàng<br /><em>phủ kín</em><br />khán đài.</h1>
          <p className="hero-copy">Mua vé theo khu vực và cổ vũ Thanh Hóa FC trên sân nhà.</p>
          <div className="hero-buttons">
            <a className="primary-button hero-cta" href="#lich-thi-dau"><TicketIcon size={20} /> Xem vé trận đấu <ArrowRight size={19} /></a>
            <a className="hero-help" href="#huong-dan">Hướng dẫn mua vé <ArrowDownRight size={18} /></a>
          </div>
        </div>
        <div className="shell hero-caption"><span><MapPin size={15} /> SÂN NHÀ · THANH HÓA</span><a href="#lich-thi-dau" aria-label="Cuộn đến lịch thi đấu"><ArrowDown size={18} /></a></div>
      </section>
      <div className="shell next-strip">
        <div className="next-inner">
          <p className="next-label"><Zap size={17} /> Trận kế tiếp</p>
          {next ? <>
            <div className="next-teams">
              <Crest team={next.homeTeam} home /><div className="next-name">{next.homeTeam.shortName ?? next.homeTeam.name} <span>vs</span> {next.awayTeam.shortName ?? next.awayTeam.name}</div><Crest team={next.awayTeam} />
            </div>
            <p className="next-date"><CalendarDays size={16} /> {kickoff(next)} {next.demo && <small>Lịch minh họa</small>}</p>
            <button type="button" onClick={() => chooseMatch(next)} className={'next-action ' + (bookable(next) ? 'primary-button' : 'quiet-button')}>
              {bookable(next) ? 'Chọn vé' : 'Xem trận đấu'} <ChevronRight size={17} />
            </button>
          </> : <p className="next-empty">{load === 'loading' ? 'Đang tải lịch…' :
            load === 'error' ? 'Tạm thời chưa tải được lịch thi đấu' : 'Chưa có trận đấu sắp tới'}</p>}
        </div>
      </div>
      <section className="shell fixtures" id="lich-thi-dau">
        <div className="section-head">
          <div><p className="eyebrow"><span /> LỊCH THI ĐẤU</p><h2>Trận đấu & vé<span>.</span></h2></div>
          <div className="tabs" aria-label="Lọc lịch thi đấu">
            <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Tất cả trận</button>
            <button aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>Đang mở bán</button>
          </div>
        </div>
        {load === 'demo' && <div className="demo-notice"><span>Lịch minh họa để trải nghiệm giao diện. Chưa có dữ liệu mở bán.</span><button onClick={loadFixtures}>Tải lại lịch <ArrowRight size={14} /></button></div>}
        {load === 'loading' && <>
          <p className="sr-only" role="status">Đang tải lịch thi đấu…</p>
          <div className="fixture-grid" aria-hidden="true">
            {[0, 1, 2].map((slot) => <div key={slot} className="fixture-placeholder"><i /><span /><b /></div>)}
          </div>
        </>}
        {load === 'error' && <div className="empty flex flex-wrap items-center justify-between gap-3" role="status">
          Chưa tải được lịch thi đấu.<button className="quiet-button" onClick={loadFixtures}>Thử lại <ArrowRight size={16} /></button>
        </div>}
        {(load === 'live' || load === 'demo') && !visible.length && <p className="empty">
          {filter === 'open' ? 'Hiện chưa có trận đấu đang mở bán.' : 'Chưa có trận đấu được công bố.'}
        </p>}
        {visible.length > 0 && <div className="fixture-grid">{visible.map((match) => <Fixture match={match} choose={chooseMatch} key={match.id} />)}</div>}
        {cursor && <button className="quiet-button more-button" disabled={loadingMore} onClick={() => void more()}>{loadingMore ? 'Đang tải…' : 'Xem thêm trận'} <ArrowRight size={16} /></button>}
        {moreError && <p className="form-alert error" role="alert">Không thể tải thêm trận. Vui lòng bấm xem thêm để thử lại.</p>}
      </section>
      <section id="so-do-san" className="shell zone-venue">
        <div className="section-head"><div><h2>Sơ đồ sân Thanh Hóa</h2>
          <p>Chọn khán đài trên sơ đồ để xem các khu vực và sức chứa.</p></div></div>
        {venue.data && <StadiumPicker layout={venue.data} selection={null} canChoose={false} locked={false} onChoose={() => {}} preview />}
        {venue.isPending && <p className="empty" role="status">Đang tải sơ đồ sân…</p>}
        {venue.isError && <p className="empty">Chưa tải được sơ đồ. <button className="quiet-button" onClick={() => void venue.refetch()}>Tải lại</button></p>}
      </section>
      <section id="huong-dan" className="guide">
        <div className="shell guide-inner">
          <div className="section-head"><div><p className="eyebrow"><span /> VÉ ĐIỆN TỬ</p><h2>Từ đặt vé đến vào sân</h2></div><QrCode className="guide-icon" size={38} /></div>
          <div className="guide-grid">{steps.map(({ Icon, title, text }) => <article key={title}><span><Icon size={23} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
        </div>
      </section>
      <NewsBoard />
    </main>
    <SiteFooter navigation={navigation} showTickets={showTickets} />
    {selection && (selection.demo ? <Booking key={selection.id} active={!account} match={selection} user={user}
      close={() => setSelection(null)} signIn={() => setAccount('login')} openTickets={() => { setSelection(null); setAccount('tickets'); }} /> :
      <OnlineBooking key={selection.id} active={!account} initialView={bookingView} match={selection} user={user} cart={cart} onCart={updateCart}
        close={() => setSelection(null)} signIn={() => setAccount('login')} openTickets={() => { setSelection(null); setAccount('tickets'); }} />)}
    {emptyCart && <Modal title="Giỏ hàng" onClose={() => setEmptyCart(false)}><p className="empty">Giỏ hàng chưa có vé.</p>
      <a className="quiet-button" href="#lich-thi-dau" onClick={() => setEmptyCart(false)}>Xem lịch thi đấu <ArrowRight size={16} /></a></Modal>}
    {account && <Account mode={account} changeMode={setAccount} user={user} onClose={() => setAccount(null)}
      afterLogin={() => setAccount(selection ? null : 'tickets')} />}
  </>;
}
