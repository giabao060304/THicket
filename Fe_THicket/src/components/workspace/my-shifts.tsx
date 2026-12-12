'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, Clock3, MapPin, Power, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { api, viDate } from '@/lib/ticketing';
import { localTime, matchName, states } from './data';
import { Blank, More, Notice, SectionHeader, useRows } from './records';
import { useWorkspace } from './scope';
import { inShift, shiftPeriods, useClock, withinShift, type Shift } from './shift-timing';

const workPages: Record<string, { page: string; label: string }> = {
  TICKET_SALES: { page: 'counter', label: 'Mở quầy bán vé' },
  CHECK_IN: { page: 'scan', label: 'Mở soát vé' },
  SUPPORT: { page: 'support-assigned', label: 'Mở hỗ trợ khách' },
};

export function MyShifts({ go }: { go: (page: string) => void }) {
  const { userId } = useWorkspace();
  const cache = useQueryClient();
  const now = useClock();
  const [history, setHistory] = useState(false);
  const shifts = useRows<Shift>('staff-assignments/me' + (history ? '' : '?upcoming=true'));
  const clock = useMutation({
    mutationFn: ({ id, entering }: { id: string; entering: boolean }) =>
      api('staff-assignments/me/' + id + (entering ? '/start' : '/end'), { method: 'POST', session: true }),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['access', userId] }),
        cache.invalidateQueries({ queryKey: ['workspace', userId] }),
      ]);
    },
  });
  const items = (shifts.data?.pages.flatMap((page) => page.items) ?? []).filter((shift) =>
    history || (!shift.cancelledAt && !!shift.endsAt && Date.parse(shift.endsAt) > now));
  items.sort((a, b) => (history ? -1 : 1) * (Date.parse(a.startsAt ?? '') - Date.parse(b.startsAt ?? '')));

  return <>
    <SectionHeader title="Ca của tôi" description="Bấm vào ca để mở công việc được phân. Quyền thao tác dừng khi hết giờ hoặc khi bạn kết thúc ca.">
      <button type="button" className="ws-button" aria-pressed={history} onClick={() => setHistory(!history)}>{history ? 'Ca sắp tới' : 'Xem lịch sử'}</button>
      <button type="button" className="ws-button ws-icon" aria-label="Tải lại lịch ca" onClick={() => void shifts.refetch()}><RefreshCw size={17} /></button>
    </SectionHeader>
    {clock.isError && <Notice error={clock.error} />}
    {shifts.isPending && <Notice>Đang tải lịch ca…</Notice>}
    {shifts.isError && <Notice error={shifts.error} retry={() => void shifts.refetch()} />}
    {shifts.isSuccess && !items.length && <Blank>{history ? 'Bạn chưa có lịch sử ca.' : 'Bạn chưa có ca đang diễn ra hoặc sắp tới.'}</Blank>}
    <div className="ws-shifts">{items.map((shift) => {
      const active = inShift(shift, now);
      const current = withinShift(shift, now);
      const work = workPages[shift.duty];
      const status = shift.cancelledAt ? 'Đã hủy' : active ? 'Đang vào ca' : current ? shift.clockedOutAt ? 'Đã kết thúc ca' : 'Có thể vào ca'
        : shift.endsAt && Date.parse(shift.endsAt) <= now ? 'Đã hết ca' : 'Chưa đến giờ';
      const date = shift.startsAt ? viDate.format(new Date(shift.startsAt)) : 'Chưa có ngày';
      const time = shift.period ? shiftPeriods[shift.period] : shift.startsAt && shift.endsAt
        ? `${localTime(shift.startsAt)}–${localTime(shift.endsAt)}` : 'Chưa có khung giờ';

      return <article className="ws-panel ws-pad ws-shift-card" key={shift.id} data-active={active}>
        <div className="ws-shift-heading"><div><h2>{states[shift.duty] ?? shift.duty}</h2><p>{matchName(shift.match)}</p></div>
          <span className="ws-shift-status" data-active={active}><i />{status}</span></div>
        <div className="ws-shift-details">
          <span><CalendarDays size={16} /> {date}</span><span><Clock3 size={16} /> {time}</span>
          {shift.gate && <span><MapPin size={16} /> {shift.gate.name || shift.gate.code}</span>}
        </div>
        {shift.clockedInAt && <p className="ws-shift-attendance">Vào lúc {localTime(shift.clockedInAt)}
          {shift.clockedOutAt && ` · Kết thúc lúc ${localTime(shift.clockedOutAt)}`}</p>}
        {current && <div className="ws-shift-actions">
          <button type="button" className={active ? 'ws-button' : 'ws-button ws-primary'} disabled={clock.isPending}
            onClick={() => clock.mutate({ id: shift.id, entering: !active })}><Power size={16} />{active ? 'Kết thúc ca' : 'Vào ca'}</button>
          {active && work && <button type="button" className="ws-button ws-primary" onClick={() => go(work.page)}>{work.label}<ArrowRight size={16} /></button>}
        </div>}
      </article>;
    })}</div>
    <More has={shifts.hasNextPage} loading={shifts.isFetchingNextPage} load={() => void shifts.fetchNextPage()} />
  </>;
}
