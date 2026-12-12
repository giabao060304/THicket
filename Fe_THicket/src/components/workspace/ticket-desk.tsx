'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useState } from 'react';
import { bookable, kickoff } from '@/lib/ticketing';
import type { Match, User } from '@/lib/ticketing';
import { Booking } from '../booking';
import { Crest } from '../team-crest';
import { inShift, useClock, type Shift } from './shift-timing';
import { Blank, More, Notice, SectionHeader, useRows } from './records';
import { useWorkspace } from './scope';

export function TicketDesk({ user, showTickets }: { user: User; showTickets: () => void }) {
  const { userId } = useWorkspace();
  const cache = useQueryClient();
  const now = useClock();
  const shifts = useRows<Shift>('staff-assignments/me?duty=TICKET_SALES&upcoming=true');
  const matches = Array.from(new Map((shifts.data?.pages.flatMap((page) => page.items) ?? [])
    .filter((shift) => inShift(shift, now) && bookable(shift.match)).map((shift) => [shift.matchId, shift.match])).values());
  const [match, setMatch] = useState<Match>();
  return <>
    <SectionHeader title="Quầy bán vé" description="Chọn trận trong ca, khu vực và số lượng. Phát hành vé sau khi thu tiền." />
    {shifts.isError && <Notice error={shifts.error} retry={() => void shifts.refetch()} />}
    {shifts.isPending && <Notice>Đang tải ca bán vé…</Notice>}
    {shifts.isSuccess && !matches.length && <Blank>Chưa có trận mở bán trong ca của bạn.</Blank>}
    <div className="ws-card-grid">{matches.map((item) => <article className="ws-panel ws-pad ws-match-card" key={item.id}>
      <div className="ws-match-crests"><Crest team={item.homeTeam} home /><span>vs</span><Crest team={item.awayTeam} /></div>
      <h2>{item.homeTeam.name} – {item.awayTeam.name}</h2>
      <p><CalendarDays size={16} />{kickoff(item)}</p><p><MapPin size={16} />{item.stadium.name}</p>
      <button className="ws-button ws-primary" onClick={() => setMatch(item)}><Ticket size={17} />Chọn khu vực<ArrowUpRight size={16} /></button>
    </article>)}</div>
    <More has={shifts.hasNextPage} loading={shifts.isFetchingNextPage} load={() => void shifts.fetchNextPage()} />
    {match && <Booking match={match} user={user} counter active key={match.id}
      close={() => setMatch(undefined)} signIn={() => setMatch(undefined)} openTickets={() => {
        void cache.invalidateQueries({ queryKey: ['workspace', userId] });
        setMatch(undefined); showTickets();
      }} />}
  </>;
}
