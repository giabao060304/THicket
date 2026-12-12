'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Headphones, Mail, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/ticketing';
import { dateText, entity, field, moneyText, orderLookup, pick, scopedApi, states, text, withQuery } from './data';
import type { Mutation, Row } from './data';
import { ActionDialog, Blank, More, Notice, Pill, SectionHeader, useRows } from './records';
import { useWorkspace } from './scope';

type Request = {
  id: string; subject: string; status: string; category: string; assignedTo: string | null;
  customerId: string; updatedAt: string; orderId: string | null; ticketId: string | null; resolution: string | null;
};
type Message = { id: string; senderId: string; body: string; createdAt: string };
type LinkedOrder = { id: string; code: string; status: string; totalAmount: string; tickets: { id: string; code: string; status: string }[] };

const categories = { ORDER: 'Đơn đặt vé', PAYMENT: 'Thanh toán', TICKET: 'Vé điện tử', REFUND: 'Hoàn vé', OTHER: 'Khác' };
const transitions: Record<string, string[]> = {
  OPEN: ['IN_PROGRESS', 'ESCALATED', 'CLOSED'],
  IN_PROGRESS: ['ESCALATED', 'RESOLVED', 'CLOSED'],
  ESCALATED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['OPEN', 'CLOSED'],
  CLOSED: ['OPEN'],
};
const createRequest: Mutation = {
  label: 'Gửi yêu cầu', method: 'POST', path: 'support', fields: [
    field('subject', 'Tiêu đề'), pick('category', 'Chủ đề', categories), field('body', 'Bạn cần hỗ trợ gì?', 'textarea'),
    { name: 'orderId', label: 'Đơn đặt vé', lookup: orderLookup, optional: true },
    { name: 'ticketId', label: 'Vé điện tử', optional: true, lookup: (values) => values.orderId ? {
      path: 'tickets?orderId=' + values.orderId, label: (item) => text(item.code),
    } : undefined },
  ],
};

function Thread({ request, mode, onAction }: { request: Request; mode: 'customer' | 'assigned' | 'queue'; onAction: (action: Mutation, row?: Row) => void }) {
  const { userId, permissions } = useWorkspace();
  const cache = useQueryClient();
  const manager = mode === 'queue';
  const assigned = request.assignedTo === userId && permissions.includes('support:work');
  const supportPath = 'support/' + request.id;
  const thread = useRows<Message>(supportPath + (manager ? '/admin/messages' : '/messages'));
  const messages = thread.data?.pages.flatMap((page) => page.items) ?? [];
  const order = useQuery({
    queryKey: ['workspace', userId, 'support-order', request.id, manager],
    queryFn: ({ signal }) => scopedApi<LinkedOrder | null>(supportPath + (manager ? '/admin/order' : '/order'), signal),
    enabled: Boolean(request.orderId) && mode !== 'customer', retry: false,
  });
  const [reply, setReply] = useState('');
  const [message, setMessage] = useState('');
  const closed = ['CLOSED', 'RESOLVED'].includes(request.status);
  const mutation = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object }) => api(path, { method: 'POST', body, session: true }),
    onSuccess: (_, variables) => {
      if (variables.path.endsWith('/messages')) setReply('');
      setMessage(variables.path.endsWith('/email') ? 'Đã gửi yêu cầu gửi lại vé.' : '');
      void cache.invalidateQueries({ queryKey: ['workspace', userId] });
    },
  });
  const actions: Mutation[] = [];
  if (manager && !closed) actions.push({
    label: 'Phân công', path: supportPath + '/assignee', method: 'PATCH',
    fields: [entity('userId', 'Nhân viên hỗ trợ', 'users/directory/support', { search: true })], values: () => ({ userId: request.assignedTo }),
  });
  if (manager || assigned) actions.push({
    label: 'Đổi trạng thái', path: supportPath + (manager ? '/admin/status' : '/status'), method: 'PATCH',
    fields: [pick('status', 'Trạng thái mới', Object.fromEntries((transitions[request.status] ?? []).map((key) => [key, states[key]]))),
      field('resolution', 'Ghi chú xử lý', 'textarea', true)],
  });
  if (assigned && !closed && order.data && permissions.includes('refunds:request-on-behalf') &&
    ['CONFIRMED', 'PARTIALLY_REFUNDED'].includes(order.data.status)) {
    const linked = order.data;
    actions.push({
      label: 'Chuyển yêu cầu hoàn tiền', path: 'refunds/on-behalf', method: 'POST',
      fields: [{
        ...pick('ticketIds', 'Vé cần hoàn', Object.fromEntries(linked.tickets.filter((ticket) => ticket.status === 'ISSUED').map((ticket) => [ticket.id, ticket.code]))),
        optional: !request.ticketId,
      }, field('reason', 'Lý do', 'textarea')],
      values: () => ({ ticketIds: request.ticketId }),
      body: (data) => ({ orderId: linked.id, ...(data.ticketIds ? { ticketIds: [data.ticketIds] } : {}), reason: data.reason }),
    });
  }
  return <article className="ws-panel ws-thread">
    <header className="ws-thread-head">
      <div><Pill value={request.status} /><h2>{request.subject}</h2>{request.resolution && <p>{request.resolution}</p>}</div>
      <div className="ws-actions">{actions.map((action) => <button key={action.label} className="ws-button" onClick={() => onAction(action)}>{action.label}</button>)}
        {mode === 'customer' && closed && <button className="ws-button" disabled={mutation.isPending}
          onClick={() => mutation.mutate({ path: supportPath + '/reopen' })}>Mở lại</button>}
      </div>
    </header>
    {order.isError && <Notice error={order.error} />}
    {order.data && <div className="ws-linked-order">
      <strong>Đơn {order.data.code}</strong><Pill value={order.data.status} /><span>{moneyText(order.data.totalAmount)}</span>
      {order.data.tickets.map((ticket) => <div key={ticket.id}><span>{ticket.code}</span><Pill value={ticket.status} />
        {assigned && !closed && <button className="ws-button" disabled={mutation.isPending} onClick={() =>
          mutation.mutate({ path: supportPath + '/tickets/' + ticket.id + '/email' })}><Mail size={15} />Gửi lại vé</button>}</div>)}
    </div>}
    {thread.isPending && <Notice>Đang tải trao đổi…</Notice>}
    {thread.isError && <Notice error={thread.error} retry={() => void thread.refetch()} />}
    <ol className="ws-messages">{messages.map((item) => <li key={item.id} className={item.senderId === userId ? 'ws-message-own' : ''}>
      <div><strong>{item.senderId === userId ? 'Bạn' : item.senderId === request.customerId ? 'Khách hàng' : 'Nhân viên hỗ trợ'}</strong>
        <time dateTime={item.createdAt}>{dateText(item.createdAt)}</time></div><p>{item.body}</p>
    </li>)}</ol>
    <More has={thread.hasNextPage} loading={thread.isFetchingNextPage} load={() => void thread.fetchNextPage()} />
    {message && <Notice>{message}</Notice>}
    {mutation.isError && <Notice error={mutation.error} />}
    {!closed && (mode === 'customer' || assigned) && <form className="ws-reply" onSubmit={(event) => {
      event.preventDefault();
      if (reply.trim() && !mutation.isPending) mutation.mutate({ path: supportPath + '/messages', body: { body: reply.trim() } });
    }}>
      <textarea aria-label="Nội dung phản hồi" placeholder="Nhập phản hồi…" required value={reply} maxLength={4000} rows={3}
        onChange={(event) => setReply(event.target.value)} />
      <button className="ws-button ws-primary" disabled={!reply.trim() || mutation.isPending}><Send size={16} />Gửi phản hồi</button>
    </form>}
  </article>;
}

export function SupportDesk({ mode }: { mode: 'customer' | 'assigned' | 'queue' }) {
  const { userId } = useWorkspace();
  const cache = useQueryClient();
  const [status, setStatus] = useState('');
  const path = mode === 'queue' ? 'support/queue' : mode === 'assigned' ? 'support/assigned' : 'support';
  const requests = useRows<Request>(withQuery(path, { status }));
  const items = requests.data?.pages.flatMap((page) => page.items) ?? [];
  const [selection, select] = useState('');
  const selected = items.find((item) => item.id === selection);
  const [dialog, setDialog] = useState<{ action: Mutation; row: Row }>();
  const [message, setMessage] = useState('');
  return <>
    <SectionHeader title={mode === 'customer' ? 'Yêu cầu hỗ trợ' : mode === 'queue' ? 'Hàng đợi hỗ trợ' : 'Yêu cầu được giao'}
      description={mode === 'customer' ? 'Trao đổi với đội hỗ trợ về đơn đặt vé hoặc thanh toán.' : 'Theo dõi trao đổi, đơn liên quan và tình trạng xử lý.'}>
      {mode === 'customer' && <button className="ws-button ws-primary" onClick={() => setDialog({ action: createRequest, row: {} })}><Plus size={17} />Tạo yêu cầu</button>}
    </SectionHeader>
    {message && <Notice>{message}</Notice>}
    <div className="ws-support-grid">
      <section className="ws-panel ws-support-list">
        <label className="ws-field">Trạng thái<select value={status} onChange={(event) => { setStatus(event.target.value); select(''); }}>
          <option value="">Tất cả</option>
          {Object.keys(transitions).map((key) => <option key={key} value={key}>{states[key]}</option>)}
        </select></label>
        {requests.isPending && <Notice>Đang tải yêu cầu…</Notice>}
        {requests.isError && <Notice error={requests.error} retry={() => void requests.refetch()} />}
        {requests.isSuccess && !items.length && <Blank>Chưa có yêu cầu phù hợp.</Blank>}
        {items.map((item) => <button type="button" className="ws-request" key={item.id} aria-pressed={selection === item.id} onClick={() => select(item.id)}>
          <span><strong>{item.subject}</strong><small>{categories[item.category as keyof typeof categories]} · {dateText(item.updatedAt)}</small></span><ArrowUpRight size={17} />
        </button>)}
        <More has={requests.hasNextPage} loading={requests.isFetchingNextPage} load={() => void requests.fetchNextPage()} />
      </section>
      {selected ? <Thread key={selected.id} request={selected} mode={mode} onAction={(action, row = {}) => setDialog({ action, row })} /> :
        <div className="ws-panel ws-thread-empty"><Headphones size={30} /><p>Chọn một yêu cầu để xem trao đổi.</p></div>}
    </div>
    {dialog && <ActionDialog {...dialog} dismiss={() => setDialog(undefined)} onSuccess={(value) => {
      setDialog(undefined); setMessage(value); void cache.invalidateQueries({ queryKey: ['workspace', userId] });
    }} />}
  </>;
}
