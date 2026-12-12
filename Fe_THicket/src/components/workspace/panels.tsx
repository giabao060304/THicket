'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Check, Download, Mail, QrCode, Ticket as TicketIcon, Users, Wallet } from 'lucide-react';
import { useState } from 'react';
import { currentUserQuery } from '@/lib/session';
import { api, downloadApiFile, kickoff, safeImage, ticketLocation, ticketPdf, type Ticket, type User } from '@/lib/ticketing';
import { TicketList } from '../account';
import { Modal } from '../modal';
import { catalog, fixtures, gates, matchInventory } from './catalog';
import { collect, ActionDialog, Blank, More, Notice, Pill, Records, SectionHeader, useRows, WorkspaceField } from './records';
import { entity, field, fixtureLookup, localDate, moneyText, pick, scopedApi, withQuery } from './data';
import type { Field, Mutation, Values } from './data';
import { useWorkspace } from './scope';
import { encodeImage, ImagePicker, type ImageSelection } from './image-picker';

const reportFields: Field[] = [
  field('from', 'Từ ngày', 'date'), field('to', 'Đến ngày', 'date'),
  { ...pick('period', 'Nhóm theo', { day: 'Ngày', week: 'Tuần', month: 'Tháng', year: 'Năm' }), initial: 'day' },
  { ...pick('channel', 'Kênh bán', { ONLINE: 'Trực tuyến', COUNTER: 'Tại quầy' }), optional: true },
];
type Finance = { collected: string; refunded: string; net: string };
type Report = {
  totals: Finance;
  counts: { confirmedOrders: number; soldTickets: number; uniqueBuyers: number; admissions: number };
  series: (Finance & { periodStart: string })[];
  channels: (Finance & { channel: string; provider: string })[];
  occupancyPercent: number;
};
const count = new Intl.NumberFormat('vi-VN');
function reportParams(values: Values) {
  const last = new Date(values.to + 'T00:00:00+07:00');
  last.setTime(last.getTime() + 86_400_000);
  return { ...values, from: values.from + 'T00:00:00+07:00', to: last.toISOString() };
}

export function Reports({ filterByMatch }: { filterByMatch: boolean }) {
  const { userId } = useWorkspace();
  const [values, setValues] = useState<Values>(() => ({ from: localDate(new Date(Date.now() - 29 * 86_400_000)), to: localDate(new Date()), period: 'day' }));
  const [criteria, setCriteria] = useState(() => reportParams(values));
  const [formError, setFormError] = useState('');
  const query = useQuery({
    queryKey: ['workspace', userId, 'report', criteria],
    queryFn: ({ signal }) => scopedApi<Report>(withQuery('reports/sales', criteria), signal), retry: false,
  });
  const csv = useMutation({ mutationFn: () => downloadApiFile(withQuery('reports/sales.csv', criteria), 'thicket-doanh-thu.csv') });
  const data = query.data;
  const peak = data?.series.reduce((max, item) => BigInt(item.collected) > max ? BigInt(item.collected) : max, 1n) ?? 1n;
  return <>
    <SectionHeader title="Báo cáo doanh thu" description="Theo dõi tiền thu, tiền hoàn và lượng vé theo khoảng thời gian.">
      <button className="ws-button" disabled={!data || csv.isPending} onClick={() => csv.mutate()}><Download size={17} />Tải CSV</button>
    </SectionHeader>
    {csv.isError && <Notice error={csv.error} />}
    <form className="ws-panel ws-pad ws-report-form" onSubmit={(event) => {
      event.preventDefault();
      if (values.from > values.to) { setFormError('Ngày kết thúc cần bằng hoặc sau ngày bắt đầu.'); return; }
      setFormError(''); setCriteria(reportParams(values));
    }}>
      {[...reportFields, ...(filterByMatch ? [{ ...fixtures, optional: true }] : [])].map((spec) =>
        <WorkspaceField key={spec.name} spec={spec} values={values} onChange={(value) => setValues({ ...values, [spec.name]: value })} />)}
      <button className="ws-button ws-primary"><BarChart3 size={17} />Xem báo cáo</button>
    </form>
    {formError && <p className="ws-notice ws-error" role="alert">{formError}</p>}
    {query.isPending && <Notice>Đang tổng hợp số liệu…</Notice>}
    {query.isError && <Notice error={query.error} retry={() => void query.refetch()} />}
    {data && <>
      <div className="ws-metrics">
        {[
          { label: 'Doanh thu ròng', value: moneyText(data.totals.net), Icon: Wallet },
          { label: 'Vé đã bán', value: count.format(data.counts.soldTickets), Icon: TicketIcon },
          { label: 'Khách mua vé', value: count.format(data.counts.uniqueBuyers), Icon: Users },
          { label: 'Lượt vào sân', value: count.format(data.counts.admissions), Icon: Check },
        ].map(({ Icon, label, value }) => <article key={label} className="ws-panel ws-metric"><span className="ws-icon-tile"><Icon size={19} /></span><small>{label}</small><strong>{value}</strong></article>)}
      </div>
      <div className="ws-report-grid">
        <article className="ws-panel ws-pad"><h2>Tiền thu theo kỳ</h2>
          {data.series.length === 0 ? <Blank>Chưa có giao dịch trong khoảng này.</Blank> :
            <ol className="ws-chart">{data.series.map((item) => <li key={item.periodStart}>
              <span>{localDate(item.periodStart).split('-').reverse().join('/')}</span>
              <div aria-hidden="true"><i style={{ width: Number(BigInt(item.collected) * 100n / peak) + '%' }} /></div>
              <strong>{moneyText(item.collected)}</strong>
            </li>)}</ol>}
        </article>
        <article className="ws-panel ws-pad"><h2>Đối chiếu tổng</h2><dl className="ws-breakdown">
          <div><dt>Đã thu</dt><dd>{moneyText(data.totals.collected)}</dd></div>
          <div><dt>Đã hoàn</dt><dd>{moneyText(data.totals.refunded)}</dd></div>
          <div><dt>Đơn xác nhận</dt><dd>{count.format(data.counts.confirmedOrders)}</dd></div>
          <div><dt>Tỷ lệ lấp đầy</dt><dd>{count.format(data.occupancyPercent)}%</dd></div>
        </dl>{data.channels.length > 0 && <><h3>Theo kênh</h3><dl className="ws-breakdown">{data.channels.map((item) =>
          <div key={item.channel + item.provider}><dt><Pill value={item.channel} /> <Pill value={item.provider} /></dt><dd>{moneyText(item.net)}</dd></div>)}</dl></>}
        </article>
      </div>
    </>}
  </>;
}

export function Inventory({ mode }: { mode: 'gates' | 'inventory' }) {
  const [values, setValues] = useState<Values>({});
  const isGate = mode === 'gates';
  const spec = isGate ? entity('id', 'Sân vận động', 'stadiums', { search: true }) :
    entity('id', 'Trận đấu', 'matches', { label: fixtureLookup.label });
  const selector = <div className="ws-panel ws-pad ws-context-select"><WorkspaceField spec={spec} values={values} onChange={(value) => setValues({ id: value })} /></div>;
  if (!values.id) return <>
    <SectionHeader title={isGate ? 'Cổng vào' : 'Kho vé theo khu vực'} description={isGate ? catalog.stadiums.description : 'Chọn trận sân nhà đã công bố để xem sức chứa và số vé còn lại.'} />
    {selector}<Blank>{isGate ? 'Chọn sân để xem danh sách cổng.' : 'Chọn trận đấu để xem số vé theo khu vực.'}</Blank>
  </>;
  return <Records key={values.id} resource={isGate ? gates(values.id) : matchInventory(values.id)}>{selector}</Records>;
}

export function MyTickets({ user, orders }: { user: User; orders?: boolean }) {
  return <>
    <SectionHeader title={orders ? 'Đơn đặt vé' : 'Vé điện tử'}
      description={orders ? 'Xem đơn, tiếp tục thanh toán hoặc hủy đơn còn hạn.' : 'Mở mã QR khi vào sân, tải PDF hoặc gửi vé qua email.'} />
    <div className="ws-panel ws-pad ws-customer-tickets"><TicketList key={orders ? 'orders' : 'tickets'} user={user} fixedTab initialTab={orders ? 'orders' : 'tickets'} /></div>
  </>;
}

type CounterTicket = Ticket & { order: { code: string } };
export function CounterTickets() {
  const tickets = useRows<CounterTicket>('tickets/counter/me');
  const [selected, setSelected] = useState<{ code: string; data: string }>();
  const [message, setMessage] = useState('');
  const action = useMutation({
    mutationFn: async ({ ticket, type }: { ticket: CounterTicket; type: 'qr' | 'pdf' | 'email' }) => {
      setMessage('');
      if (type === 'pdf') return ticketPdf(ticket.id);
      if (type === 'email') {
        await api('tickets/' + ticket.id + '/email', { method: 'POST', session: true });
        setMessage('Đã gửi yêu cầu gửi vé qua email.'); return;
      }
      const result = await scopedApi<{ qrDataUrl: string }>('tickets/' + ticket.id + '/qr');
      if (result.qrDataUrl.startsWith('data:image/png;base64,')) setSelected({ code: ticket.code, data: result.qrDataUrl });
    },
  });
  const items = tickets.data?.pages.flatMap((page) => page.items) ?? [];
  return <>
    <SectionHeader title="Vé tại quầy" description="Mở QR, tải PDF để in hoặc gửi lại vé cho khách." />
    {tickets.isPending && <Notice>Đang tải vé…</Notice>}
    {tickets.isError && <Notice error={tickets.error} retry={() => void tickets.refetch()} />}
    {action.isError && <Notice error={action.error} />}
    {message && <Notice>{message}</Notice>}
    {tickets.isSuccess && !items.length && <Blank>Chưa có vé được phát hành tại quầy của bạn.</Blank>}
    <div className="ws-card-grid">{items.map((ticket) => <article className="ws-panel ws-pad ws-issued" key={ticket.id}>
      <div><Pill value={ticket.status} /><small>{ticket.order.code}</small></div>
      <h2>{ticket.match.home} – {ticket.match.away}</h2>
      <p>{kickoff(ticket.match)} · {ticket.match.stadium}</p>
      <p>{ticketLocation(ticket.location)}</p>
      <code>{ticket.code}</code>
      <div className="ws-actions">
        <button className="ws-button" disabled={action.isPending} onClick={() => action.mutate({ ticket, type: 'qr' })}><QrCode size={16} />QR</button>
        <button className="ws-button" disabled={action.isPending} onClick={() => action.mutate({ ticket, type: 'pdf' })}><Download size={16} />PDF</button>
        <button className="ws-button" disabled={action.isPending} onClick={() => action.mutate({ ticket, type: 'email' })}><Mail size={16} />Gửi email</button>
      </div>
    </article>)}</div>
    <More has={tickets.hasNextPage} loading={tickets.isFetchingNextPage} load={() => void tickets.fetchNextPage()} />
    {selected && <Modal title="Mã QR vé" onClose={() => setSelected(undefined)} className="ws-dialog"><img className="ticket-qr" src={selected.data} width={220} height={220} alt={'Mã QR vé ' + selected.code} /></Modal>}
  </>;
}

const profileFields = [field('fullName', 'Họ tên'), { ...field('phone', 'Số điện thoại', 'text', true), nullable: true }];
const passwordChange: Mutation = {
  label: 'Đổi mật khẩu', method: 'POST', path: 'auth/change-password',
  fields: [field('currentPassword', 'Mật khẩu hiện tại', 'password'), { ...field('password', 'Mật khẩu mới', 'password'), minLength: 12 }],
};
export function Profile({ user }: { user: User }) {
  const cache = useQueryClient();
  const [values, setValues] = useState<Values>({ fullName: user.fullName, phone: user.phone ?? '' });
  const [avatar, setAvatar] = useState<ImageSelection>(undefined);
  const [password, setPassword] = useState(false);
  const [message, setMessage] = useState('');
  const profile = useMutation({
    mutationFn: async () => {
      const body = collect(profileFields, values);
      if (avatar === null) body.avatarUrl = null;
      else if (avatar) body.avatarImage = await encodeImage(avatar);
      return api<User>('users/me', { method: 'PATCH', session: true, body });
    },
    onSuccess: (data) => {
      cache.setQueryData(currentUserQuery.queryKey, data);
      setAvatar(undefined);
      setMessage('Đã lưu hồ sơ.');
    },
  });
  return <>
    <SectionHeader title="Hồ sơ cá nhân" description="Cập nhật thông tin liên hệ và quản lý mật khẩu." />
    <form className="ws-panel ws-pad ws-profile-form" onSubmit={(event) => { event.preventDefault(); if (!profile.isPending) profile.mutate(); }}>
      <div className="ws-profile-mail"><span className="ws-icon-tile"><Mail size={21} /></span><div><small>Email đăng nhập</small><strong>{user.email}</strong></div></div>
      <div className="ws-form-grid">
        {profileFields.map((spec) => <WorkspaceField key={spec.name} spec={spec} values={values} onChange={(value) => setValues({ ...values, [spec.name]: value })} />)}
        <ImagePicker label="Ảnh đại diện" selection={avatar} existing={safeImage(user.avatarUrl)}
          disabled={profile.isPending} onChange={(selection) => { setAvatar(selection); setMessage(''); }} />
      </div>
      {profile.isError && <Notice error={profile.error} />}
      {message && <Notice>{message}</Notice>}
      <div className="ws-actions"><button className="ws-button ws-primary" disabled={profile.isPending}><Check size={17} />Lưu hồ sơ</button>
        <button type="button" className="ws-button" onClick={() => setPassword(true)}>Đổi mật khẩu</button></div>
    </form>
    {password && <ActionDialog action={passwordChange} row={{}} dismiss={() => setPassword(false)} onSuccess={() => {
      setPassword(false); setMessage('Đã đổi mật khẩu.'); void cache.invalidateQueries({ queryKey: currentUserQuery.queryKey });
    }} />}
  </>;
}
