'use client';

import Image from 'next/image';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { googleLogout } from '@react-oauth/google';
import {
  ArrowRight, ArrowUpRight, BarChart3, Bell, BookOpen, CalendarDays, ClipboardList, Clock3,
  DoorOpen, Headphones, History, House, LayoutDashboard, LogOut, MapPin, Menu, Newspaper,
  QrCode, ReceiptText, Settings2, ShieldCheck, Tag, Ticket, Trophy, UserRound, Users, Wallet, X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { accessQuery, roleNames } from '@/lib/access';
import { currentUserQuery } from '@/lib/session';
import { api, safeImage, type User } from '@/lib/ticketing';
import { Account } from '../account';
import { catalog } from './catalog';
import { CheckIn } from './check-in';
import { operations } from './operations';
import { CounterTickets, Inventory, MyTickets, Profile, Reports } from './panels';
import { Notice, Records } from './records';
import { WorkspaceScope, useWorkspace } from './scope';
import { MyShifts } from './my-shifts';
import { SupportDesk } from './support';
import { TicketDesk } from './ticket-desk';

type NavigationItem = { id: string; label: string; icon: LucideIcon; permissions?: string[]; description?: string };
type NavigationGroup = { label: string; items: NavigationItem[] };
const overview = { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard };
const backOffice: NavigationGroup[] = [
  { label: 'Điều hành', items: [
    { id: 'reports', label: 'Báo cáo doanh thu', icon: BarChart3, permissions: ['reports:read'], description: 'Xem doanh thu ròng, số vé bán và lượt vào sân.' },
    { id: 'matches', label: 'Trận đấu', icon: CalendarDays, permissions: ['matches:write'], description: 'Lập lịch, cấu hình giá và mở bán vé.' },
    { id: 'assignments', label: 'Phân ca nhân viên', icon: ClipboardList, permissions: ['staff-assignments:read', 'staff-assignments:write'], description: 'Sắp xếp ca bán vé và soát vé theo trận.' },
    { id: 'inventory', label: 'Kho vé theo khu vực', icon: MapPin, permissions: ['match-seats:write'] },
  ] },
  { label: 'Tại sân', items: [
    { id: 'counter', label: 'Quầy bán vé', icon: Ticket, permissions: ['sales:counter'], description: 'Bán vé theo khu vực và thu tiền mặt trong ca làm.' },
    { id: 'counter-orders', label: 'Giao dịch tại quầy', icon: ReceiptText, permissions: ['sales:counter'], description: 'Kiểm tra giao dịch và tiếp tục đơn còn hạn.' },
    { id: 'counter-tickets', label: 'Vé tại quầy', icon: Ticket, permissions: ['sales:counter'] },
    { id: 'scan', label: 'Soát vé tại cổng', icon: QrCode, permissions: ['check-ins:write'], description: 'Đọc QR, đối chiếu vé và xác nhận vào sân.' },
    { id: 'my-shifts', label: 'Ca của tôi', icon: Clock3, permissions: ['staff:workspace', 'sales:counter', 'check-ins:write'], description: 'Xem nhiệm vụ, trận đấu và giờ làm được giao.' },
    { id: 'my-check-history', label: 'Lượt soát của tôi', icon: History, permissions: ['check-ins:write'] },
    { id: 'check-history', label: 'Lịch sử soát vé', icon: DoorOpen, permissions: ['check-ins:read'] },
  ] },
  { label: 'Giao dịch và hỗ trợ', items: [
    { id: 'orders', label: 'Đơn đặt vé', icon: ReceiptText, permissions: ['orders:read'] },
    { id: 'payments', label: 'Đối soát thanh toán', icon: Wallet, permissions: ['payments:read', 'payments:reconcile'] },
    { id: 'refunds', label: 'Xử lý hoàn vé', icon: History, permissions: ['refunds:read', 'refunds:manage'] },
    { id: 'promotions', label: 'Khuyến mãi', icon: Tag, permissions: ['promotions:read', 'promotions:write'] },
    { id: 'support-queue', label: 'Hàng đợi hỗ trợ', icon: Headphones, permissions: ['support:manage'], description: 'Tiếp nhận và phân công yêu cầu của khách.' },
    { id: 'support-assigned', label: 'Hỗ trợ được giao', icon: Headphones, permissions: ['support:work'], description: 'Trả lời khách, gửi lại vé và chuyển yêu cầu hoàn.' },
  ] },
  { label: 'Danh mục', items: [
    { id: 'teams', label: 'Đội bóng', icon: Users, permissions: ['teams:read', 'teams:write'] },
    { id: 'competitions', label: 'Giải đấu', icon: Trophy, permissions: ['competitions:read', 'competitions:write'] },
    { id: 'seasons', label: 'Mùa giải', icon: CalendarDays, permissions: ['seasons:read', 'seasons:write'] },
    { id: 'stadiums', label: 'Sân vận động', icon: MapPin, permissions: ['stadiums:read', 'stadiums:write'] },
    { id: 'gates', label: 'Cổng vào', icon: DoorOpen, permissions: ['stadiums:read', 'stadiums:write'] },
    { id: 'stands', label: 'Khán đài', icon: LayoutDashboard, permissions: ['stands:read', 'stands:write'] },
    { id: 'sections', label: 'Khu vực', icon: LayoutDashboard, permissions: ['sections:read', 'sections:write'] },
  ] },
  { label: 'Nội dung', items: [
    { id: 'news', label: 'Tin tức', icon: Newspaper, permissions: ['news:write'] },
    { id: 'notify-delivery', label: 'Gửi thông báo', icon: Bell, permissions: ['notifications:write'] },
  ] },
  { label: 'Quản trị', items: [
    { id: 'users', label: 'Tài khoản', icon: Users, permissions: ['users:read', 'users:write'], description: 'Quản lý hồ sơ và gán vai trò cho tài khoản.' },
    { id: 'roles', label: 'Vai trò và phân quyền', icon: ShieldCheck, permissions: ['roles:read', 'roles:write'], description: 'Xem và cấu hình quyền theo vai trò.' },
    { id: 'settings', label: 'Cấu hình hệ thống', icon: Settings2, permissions: ['settings:read', 'settings:write'] },
    { id: 'audit', label: 'Nhật ký hoạt động', icon: History, permissions: ['audit-logs:read'] },
  ] },
];
const accountLinks: NavigationGroup[] = [
  { label: 'Vé và đơn hàng', items: [
    { id: 'my-tickets', label: 'Vé điện tử', icon: Ticket, description: 'Mở QR hoặc tải vé trước khi đến sân.' },
    { id: 'my-orders', label: 'Đơn đặt vé', icon: ReceiptText, description: 'Theo dõi đơn và tiếp tục thanh toán.' },
    { id: 'my-refunds', label: 'Hoàn vé', icon: Wallet, description: 'Gửi yêu cầu hoàn vé và xem kết quả xử lý.' },
  ] },
  { label: 'Tài khoản', items: [
    { id: 'my-support', label: 'Yêu cầu hỗ trợ', icon: Headphones, description: 'Trao đổi với đội hỗ trợ về vé hoặc thanh toán.' },
    { id: 'inbox', label: 'Thông báo', icon: Bell, description: 'Xem cập nhật từ THicket.' },
    { id: 'profile', label: 'Hồ sơ cá nhân', icon: UserRound, description: 'Cập nhật họ tên, liên hệ và mật khẩu.' },
  ] },
];

const shortcuts: Record<string, string[]> = {
  ADMIN: ['users', 'roles', 'reports', 'matches', 'settings', 'audit'],
  MANAGER: ['reports', 'matches', 'assignments', 'payments', 'refunds', 'support-queue'],
  STAFF: ['my-shifts', 'counter', 'scan', 'support-assigned', 'inbox'],
};
const roleOrder = ['ADMIN', 'MANAGER', 'STAFF', 'CUSTOMER'];

function Brand() {
  return <Link href="/" className="ws-brand"><Image className="ws-brand-symbol" src="/teams/thanh-hoa-fc.webp" width={40} height={40} alt="CLB Thanh Hóa FC" /><span>THicket<span>.</span></span></Link>;
}

function Welcome({ user, staff, items, route }: { user: User; staff: boolean; items: NavigationItem[]; route: string }) {
  const { roles } = useWorkspace();
  const mainRole = (staff ? roleOrder.find((role) => roles.includes(role) && role !== 'CUSTOMER') : 'CUSTOMER') ?? roles[0];
  const priority = staff && mainRole ? shortcuts[mainRole] ?? [] : ['my-tickets', 'my-orders', 'my-refunds', 'my-support', 'inbox', 'profile'];
  const cards = [...new Set([...priority, ...items.filter((item) => item.description).map((item) => item.id)])]
    .map((id) => items.find((item) => item.id === id)).filter((item): item is NavigationItem => Boolean(item)).slice(0, priority.length || 6);
  return <>
    <section className="ws-welcome">
      <div>
        <span className="ws-welcome-role">{staff ? roleNames[mainRole] ?? 'Nhân sự THicket' : 'Tài khoản THicket'}</span>
        <h1>Chào, {user.fullName}</h1>
        <p>{staff ? 'Mở công việc cần xử lý hôm nay.' : 'Quản lý vé, đơn đặt và yêu cầu của bạn.'}</p>
        {cards[0] && <Link className="ws-button ws-primary" href={route + '?tab=' + cards[0].id}>{cards[0].label}<ArrowRight size={17} /></Link>}
      </div>
    </section>
    <div className="ws-shortcuts-title"><h2>{staff ? 'Công việc' : 'Truy cập nhanh'}</h2></div>
    <div className="ws-shortcuts">{cards.map(({ id, label, icon: Icon, description }) =>
      <Link key={id} className="ws-shortcut ws-panel" href={route + '?tab=' + id}>
        <span className="ws-icon-tile"><Icon size={22} /></span><ArrowUpRight className="ws-shortcut-arrow" size={18} />
        <strong>{label}</strong>{description && <p>{description}</p>}
      </Link>)}
    </div>
  </>;
}

function Content({ page, user, go }: { page: string; user: User; go: (id: string) => void }) {
  const { permissions } = useWorkspace();
  switch (page) {
    case 'reports': return <Reports filterByMatch={permissions.includes('matches:write')} />;
    case 'counter': return <TicketDesk user={user} showTickets={() => go('counter-tickets')} />;
    case 'counter-tickets': return <CounterTickets />;
    case 'scan': return <CheckIn />;
    case 'my-shifts': return <MyShifts go={go} />;
    case 'support-queue': return <SupportDesk mode="queue" />;
    case 'support-assigned': return <SupportDesk mode="assigned" />;
    case 'my-support': return <SupportDesk mode="customer" />;
    case 'my-tickets': return <MyTickets user={user} />;
    case 'my-orders': return <MyTickets user={user} orders />;
    case 'profile': return <Profile user={user} />;
    case 'inventory': return <Inventory mode="inventory" />;
    case 'gates': return <Inventory mode="gates" />;
    default: {
      const resource = catalog[page] ?? operations[page];
      return resource ? <Records resource={resource} /> : null;
    }
  }
}

function Entry({ staff, user, loading, error, reload }: {
  staff: boolean; user: User | null; loading: boolean; error?: unknown; reload: () => void;
}) {
  const [login, setLogin] = useState<'login' | 'register' | 'tickets' | 'verify' | 'reset' | null>(null);
  return <div className="ws-entry">
    <header><Brand /><Link href="/" className="ws-button"><House size={17} />Trang bán vé</Link></header>
    <section className="ws-panel">
      <span className="ws-icon-tile">{staff ? <ShieldCheck size={27} /> : <Ticket size={27} />}</span>
      <h1>{staff ? 'Khu điều hành' : 'Tài khoản THicket'}</h1>
      {loading ? <Notice>Đang kiểm tra phiên đăng nhập…</Notice> :
        error ? <Notice error={error} retry={reload} /> :
        user ? <><p>Tài khoản này có thể mua vé và quản lý đơn đặt vé.</p><Link className="ws-button ws-primary" href="/tai-khoan">Đến tài khoản<ArrowRight size={17} /></Link></> :
        <><p>{staff ? 'Đăng nhập tài khoản nhân sự để mở các công việc được cấp quyền.' : 'Đăng nhập để quản lý vé và theo dõi đơn đặt.'}</p>
          <button className="ws-button ws-primary" onClick={() => setLogin('login')}>Đăng nhập<ArrowRight size={17} /></button></>}
    </section>
    {login && !user && <Account mode={login} changeMode={setLogin} user={null} onClose={() => setLogin(null)} afterLogin={() => setLogin(null)} />}
  </div>;
}

export function Workspace({ staff }: { staff: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const cache = useQueryClient();
  const session = useQuery(currentUserQuery);
  const user = session.data ?? null;
  const avatar = safeImage(user?.avatarUrl ?? null);
  const access = useQuery(accessQuery(user?.id));
  const permissions = access.data?.permissions ?? [];
  const scope = { userId: user?.id ?? '', roles: access.data?.roles ?? [], permissions };
  const permitted = backOffice.map((group) => ({
    ...group, items: group.items.filter((item) => item.permissions?.some((permission) => permissions.includes(permission))),
  })).filter((group) => group.items.length);
  const groups = staff ? [...permitted, { label: 'Cá nhân', items: accountLinks[1].items.filter((item) => item.id !== 'my-support') }] : accountLinks;
  const menu = groups.flatMap((group) => group.items);
  const requestedTab = params.get('tab');
  const employee = staff && scope.roles.includes('STAFF') && !scope.roles.some((role) => ['ADMIN', 'MANAGER'].includes(role));
  const current = menu.find((item) => item.id === requestedTab) ??
    (employee && requestedTab !== 'overview' ? menu.find((item) => item.id === 'my-shifts') : undefined) ?? overview;
  const [mobile, setMobile] = useState(false);
  const route = staff ? '/admin' : '/tai-khoan';
  const go = (page: string) => router.push(route + '?tab=' + page, { scroll: true });

  const logout = useMutation({
    mutationFn: () => api('auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await cache.cancelQueries();
      cache.removeQueries({ queryKey: ['workspace'] });
      cache.removeQueries({ queryKey: ['access'] });
      cache.setQueryData(currentUserQuery.queryKey, null);
      googleLogout();
      router.replace('/');
    },
  });

  if (!user || (staff && (access.isPending || access.isError || !permitted.length))) {
    const error = session.error ?? (staff ? access.error : null);
    return <Entry staff={staff} user={user} loading={session.isPending || Boolean(staff && user && access.isPending)}
      error={error} reload={() => void (user ? access.refetch() : session.refetch())} />;
  }

  return <WorkspaceScope.Provider value={scope}>
    <div className="ws-shell">
      <a href="#workspace-main" className="skip-link">Đến nội dung chính</a>
      <aside className={'ws-sidebar' + (mobile ? ' ws-sidebar-open' : '')} id="workspace-navigation">
        <div className="ws-sidebar-brand"><Brand /><button className="ws-button ws-mobile-menu" type="button" aria-label="Đóng điều hướng" onClick={() => setMobile(false)}><X size={20} /></button></div>
        <nav aria-label={staff ? 'Khu điều hành' : 'Tài khoản'}>
          <Link className="ws-nav-link" href={route + '?tab=overview'} aria-current={current.id === 'overview' ? 'page' : undefined} onClick={() => setMobile(false)}><LayoutDashboard size={18} />Tổng quan</Link>
          {groups.map((group) => <section key={group.label}><h2>{group.label}</h2>{group.items.map(({ icon: Icon, id, label }) =>
            <Link key={id} className="ws-nav-link" href={route + '?tab=' + id} aria-current={current.id === id ? 'page' : undefined}
              onClick={() => setMobile(false)}><Icon size={18} />{label}</Link>)}</section>)}
        </nav>
        <div className="ws-sidebar-footer"><Link href="/" className="ws-nav-link"><House size={18} />Trang bán vé</Link></div>
      </aside>
      {mobile && <button className="ws-scrim" aria-label="Đóng điều hướng" onClick={() => setMobile(false)} />}
      <div className="ws-content">
        <header className="ws-topbar">
          <div className="ws-crumb"><button className="ws-button ws-mobile-menu" type="button" aria-label="Mở điều hướng" aria-controls="workspace-navigation"
            aria-expanded={mobile} onClick={() => setMobile(true)}><Menu size={20} /></button>
            <BookOpen size={17} /><span>{staff ? 'Điều hành' : 'Tài khoản'}</span><span className="ws-crumb-slash">/</span><strong>{current.label}</strong>
          </div>
          <div className="ws-user-tools">
            {permitted.length > 0 && <Link href={staff ? '/tai-khoan' : '/admin'} className="ws-button ws-switch">
              {staff ? <UserRound size={17} /> : <ShieldCheck size={17} />}<span>{staff ? 'Tài khoản' : 'Điều hành'}</span>
            </Link>}
            <Link className="ws-avatar" href={route + '?tab=profile'} aria-label={'Hồ sơ ' + user.fullName}>
              <span>{user.fullName.trim().charAt(0).toLocaleUpperCase('vi')}</span>
              {avatar && <img key={avatar} src={avatar} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true; }} />}
            </Link>
            <button className="ws-button ws-icon" aria-label="Đăng xuất" title="Đăng xuất" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut size={18} /></button>
          </div>
        </header>
        <main className="ws-main" id="workspace-main" key={user.id}>
          {logout.isError && <Notice error={logout.error} />}
          {current.id === 'overview' ? <Welcome user={user} staff={staff} items={menu} route={route} /> :
            <Content key={current.id} page={current.id} user={user} go={go} />}
        </main>
      </div>
    </div>
  </WorkspaceScope.Provider>;
}
