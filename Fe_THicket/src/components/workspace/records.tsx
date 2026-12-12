'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowRight, Check, Database, Filter, LoaderCircle, Plus, RefreshCw, Search } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Modal } from '../modal';
import { api, errorText, safeImage } from '@/lib/ticketing';
import type { Page } from '@/lib/ticketing';
import { dateText, localDate, localTime, moneyText, read, scopedApi, states, text, vietnamTime, withQuery } from './data';
import type { Column, Field, Lookup, Mutation, Resource, Row, Values } from './data';
import { useWorkspace } from './scope';
import { encodeImage, ImagePicker, type ImageSelection } from './image-picker';
import { ArticleEditor, articleDraft, articlePayload } from './article-editor';
import type { ArticleImage } from '@/lib/article-layout';

class FormError extends Error {}

export function useRows<T>(path: string, search = '', enabled = true, limit = '20') {
  const { userId } = useWorkspace();
  return useInfiniteQuery({
    queryKey: ['workspace', userId, 'list', path, search, limit],
    initialPageParam: '',
    queryFn: ({ signal, pageParam }) => scopedApi<Page<T>>(withQuery(path, { limit, search, cursor: pageParam }), signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 15_000,
    enabled,
  });
}

export function SectionHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="ws-section-head"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</header>;
}

export function Notice({ error, children, retry }: { error?: unknown; children?: ReactNode; retry?: () => void }) {
  return <div className={'ws-notice' + (error ? ' ws-error' : '')} role={error ? 'alert' : 'status'}>
    {error ? error instanceof FormError ? error.message : errorText(error) : children}
    {retry && <button className="ws-button" onClick={retry}><RefreshCw size={15} />Thử lại</button>}
  </div>;
}

export function Blank({ children }: { children: ReactNode }) {
  return <div className="ws-blank"><Database size={24} aria-hidden="true" /><p>{children}</p></div>;
}

export function More({ has, loading, load }: { has: boolean; loading: boolean; load: () => void }) {
  return has ? <div className="ws-more"><button type="button" className="ws-button" onClick={load} disabled={loading}><ArrowDown size={16} />{loading ? 'Đang tải…' : 'Tải thêm'}</button></div> : null;
}

function LookupInput({ lookup, value, onChange, label, optional, multiple, id }: {
  lookup: Lookup; value: string; onChange: (value: string) => void; label: string; optional?: boolean; multiple?: boolean; id: string;
}) {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const data = useRows<Row>(lookup.path, search, true, multiple ? '50' : '20');
  const [seen, setSeen] = useState<Record<string, string>>({});
  const options = data.data?.pages.flatMap((page) => page.items).filter((item) => !lookup.filter || lookup.filter(item)).map((item) => ({
    value: text(item[lookup.key ?? 'id']), label: lookup.label(item),
  })).filter((item) => item.value) ?? [];
  const selected = value ? value.split(',') : [];
  const missing = selected.filter((item) => !options.some((option) => option.value === item));
  const extra = missing.map((item) => ({ value: item, label: seen[item] ?? 'Mục đã chọn · ' + item }));
  return <div className="ws-lookup">
    {lookup.search && <div className="ws-lookup-search">
      <input aria-label={'Tìm ' + label.toLowerCase()} value={term} placeholder="Tìm theo tên hoặc mã…" onChange={(event) => {
        setTerm(event.target.value);
        if (!event.target.value.trim()) setSearch('');
      }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); setSearch(term.trim()); } }} />
      <button type="button" className="ws-button" aria-label="Tìm" onClick={() => setSearch(term.trim())}><Search size={16} /></button>
    </div>}
    {data.isError && <Notice error={data.error} retry={() => void data.refetch()} />}
    {multiple ? <div id={id} className="ws-options" role="group" aria-label={label}>
      {data.isPending && <small>Đang tải…</small>}
      {!data.isPending && !options.length && !extra.length && <small>Không có mục phù hợp.</small>}
      {[...extra, ...options].map((item) => <label key={item.value}>
        <input type="checkbox" checked={selected.includes(item.value)} onChange={(event) => {
          setSeen((current) => ({ ...current, [item.value]: item.label }));
          onChange((event.target.checked ? [...selected, item.value] : selected.filter((value) => value !== item.value)).join(','));
        }} /><span>{item.label}</span>
      </label>)}
    </div> : <select id={id} required={!optional} value={value} onChange={(event) => {
      const item = event.target.selectedOptions[0];
      if (item?.value) setSeen((current) => ({ ...current, [item.value]: item.text }));
      onChange(event.target.value);
    }}>
      <option value="">{data.isPending ? 'Đang tải…' : 'Chọn ' + label.toLowerCase()}</option>
      {[...extra, ...options].map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </select>}
    <More has={data.hasNextPage} loading={data.isFetchingNextPage} load={() => void data.fetchNextPage()} />
  </div>;
}

export function WorkspaceField({ spec, values, onChange }: { spec: Field; values: Values; onChange: (value: string) => void }) {
  const id = useId();
  if (spec.visible && !spec.visible(values)) return null;
  const value = values[spec.name] ?? '';
  const lookup = typeof spec.lookup === 'function' ? spec.lookup(values) : spec.lookup;
  const base = { id, required: !spec.optional, value, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(event.target.value) };
  return <div className={'ws-field' + (['textarea', 'json'].includes(spec.type ?? '') ? ' ws-field-wide' : '')}>
    <label htmlFor={id}>{spec.label}{spec.optional && <small> · Tùy chọn</small>}</label>
    {lookup ? <LookupInput key={lookup.path} lookup={lookup} id={id} value={value} onChange={onChange} label={spec.label} optional={spec.optional} multiple={spec.type === 'csv'} /> :
      spec.lookup ? <select id={id} disabled><option>Chọn mục liên quan trước</option></select> :
      spec.choices || spec.type === 'boolean' ? <select {...base}>
        <option value="">Chọn {spec.label.toLowerCase()}</option>
        {(spec.choices ?? [{ value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }]).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select> : spec.type === 'textarea' || spec.type === 'json' ? <textarea {...base} rows={5} /> :
      <input {...base} type={['csv', 'money'].includes(spec.type ?? '') ? 'text' : spec.type ?? 'text'}
        minLength={spec.minLength} min={spec.type === 'number' ? 0 : undefined} step={spec.type === 'number' ? 1 : undefined}
        pattern={spec.type === 'money' ? '[0-9]+' : undefined} inputMode={spec.type === 'money' ? 'numeric' : undefined}
        autoComplete={spec.type === 'password' ? 'new-password' : undefined} />}
    {spec.type === 'datetime-local' && <small>Giờ Việt Nam (UTC+7)</small>}
    {spec.help && <small>{spec.help}</small>}
  </div>;
}

function initialValue(field: Field, row: Row) {
  const value = row[field.name];
  if (value === null || value === undefined) return field.initial ?? '';
  if (field.type === 'date') return localDate(text(value));
  if (field.type === 'datetime-local') return localDate(text(value)) + 'T' + localTime(text(value));
  if (field.type === 'json') return JSON.stringify(value, null, 2);
  if (field.type === 'csv' && Array.isArray(value)) return value.join(',');
  return text(value);
}

export function collect(fields: Field[], values: Values): Row {
  const result: Row = {};
  for (const field of fields) {
    if (field.visible && !field.visible(values)) continue;
    const value = values[field.name]?.trim() ?? '';
    if (!value) {
      if (!field.optional) throw new FormError('Vui lòng nhập ' + field.label.toLowerCase() + '.');
      if (field.nullable) result[field.name] = null;
      continue;
    }
    if (field.type === 'json') {
      try { result[field.name] = JSON.parse(value); }
      catch { throw new FormError(field.label + ' phải là JSON hợp lệ.'); }
    } else if (field.type === 'csv') result[field.name] = [...new Set(value.split(/[,\n]+/).map((item) => item.trim()).filter(Boolean))];
    else if (field.type === 'datetime-local') result[field.name] = vietnamTime(value);
    else if (field.type === 'number') result[field.name] = Number(value);
    else if (field.type === 'boolean') result[field.name] = value === 'true';
    else result[field.name] = field.type === 'password' ? values[field.name] : value;
  }
  return result;
}

export function ActionDialog({ action, row, dismiss, onSuccess }: {
  action: Mutation; row: Row; dismiss: () => void; onSuccess: (message: string) => void;
}) {
  const fields = typeof action.fields === 'function' ? action.fields(row) : action.fields ?? [];
  const [images, setImages] = useState<Record<string, ImageSelection>>({});
  const [article, setArticle] = useState(() => articleDraft(text(row.body), row.inlineImages as ArticleImage[] | undefined));
  const [values, setValues] = useState<Values>(() => Object.fromEntries(fields.map((spec) => [
    spec.name, initialValue(spec, action.values?.(row) ?? row),
  ])));
  const mutation = useMutation({
    mutationFn: async () => {
      const data = collect(fields, values);
      const encoded = await Promise.all((action.images ?? []).map(async (field) => {
        const selection = images[field.upload];
        if (selection === null) return { [field.url]: null };
        if (!selection) return {};
        return { [field.upload]: await encodeImage(selection, field.maxSide) };
      }));
      Object.assign(data, ...encoded);
      if (action.articleBody) Object.assign(data, await articlePayload(article, data));
      const path = typeof action.path === 'function' ? action.path(row, values) : action.path;
      const body = action.body ? action.body(data, row) : Object.keys(data).length || fields.length ? data : undefined;
      return api(path, { method: action.method, body: body as object | undefined, session: true });
    },
    onSuccess: () => onSuccess('Đã thực hiện ' + action.label.toLowerCase() + '.'),
  });
  return <Modal title={action.label} wide={action.articleBody} onClose={() => { if (!mutation.isPending) dismiss(); }} className="ws-dialog">
    <form onSubmit={(event) => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
      {action.confirm && <p className="ws-confirm">{action.confirm}</p>}
      <div className="ws-form-grid">{fields.map((field) => <WorkspaceField key={field.name} spec={field} values={values}
        onChange={(value) => setValues((current) => {
          const next = { ...current, [field.name]: value };
          for (const dependent of fields) {
            if (typeof dependent.lookup === 'function' && dependent.lookup(current)?.path !== dependent.lookup(next)?.path) next[dependent.name] = '';
          }
          return next;
        })} />)}
        {action.images?.map((field) => {
          const source = safeImage(text(row[field.url]));
          const existing = field.privatePreview && source?.startsWith('/api/media/')
            ? source.replace('/api/media/', '/api/media/preview/') : source;
          return <ImagePicker key={field.upload} label={field.label} selection={images[field.upload]} existing={existing}
            disabled={mutation.isPending} onChange={(selection) => setImages((current) => ({ ...current, [field.upload]: selection }))} />;
        })}
        {action.articleBody && <ArticleEditor sections={article} setSections={setArticle} disabled={mutation.isPending} />}
      </div>
      {mutation.isError && <Notice error={mutation.error} />}
      <footer className="ws-form-footer">
        <button className="ws-button" type="button" disabled={mutation.isPending} onClick={dismiss}>Quay lại</button>
        <button className={'ws-button ' + (action.method === 'DELETE' ? 'ws-danger' : 'ws-primary')} disabled={mutation.isPending}>
          {mutation.isPending ? <LoaderCircle size={16} className="ws-spin" /> : <Check size={16} />}
          {mutation.isPending ? 'Đang lưu…' : action.label}
        </button>
      </footer>
    </form>
  </Modal>;
}

export function Pill({ value }: { value: unknown }) {
  const code = text(value);
  return code ? <span className={'ws-pill ws-state-' + code.toLowerCase()}>{states[code] ?? code}</span> : <>—</>;
}

function Cell({ row, column }: { row: Row; column: Column }) {
  const value = read(row, column.key);
  if (value === null || value === undefined || value === '') return <>—</>;
  switch (column.format) {
    case 'status': return <Pill value={value} />;
    case 'money': return <strong>{moneyText(value)}</strong>;
    case 'date': return <>{localDate(text(value)).split('-').reverse().join('/')}</>;
    case 'time': return <>{dateText(text(value))}</>;
    case 'json': return <code className="ws-code">{JSON.stringify(value)}</code>;
    default: return <>{typeof value === 'boolean' ? value ? 'Có' : 'Không' : text(value)}</>;
  }
}

function Details({ row, resource, close }: { row: Row; resource: Resource; close: () => void }) {
  const { userId } = useWorkspace();
  const path = resource.detailPath?.(row);
  const detail = useQuery({
    queryKey: ['workspace', userId, 'detail', path],
    queryFn: ({ signal }) => scopedApi<Row>(path!, signal), enabled: Boolean(path), retry: false,
  });
  return <Modal title="Chi tiết" onClose={close} className="ws-dialog">
    {path && detail.isPending && <Notice>Đang tải chi tiết…</Notice>}
    {detail.isError && <Notice error={detail.error} retry={() => void detail.refetch()} />}
    <dl className="ws-details">{resource.columns.map((column) => <div key={column.key}><dt>{column.label}</dt><dd><Cell row={detail.data ?? row} column={column} /></dd></div>)}</dl>
    {detail.data && typeof detail.data.body === 'string' && <p className="ws-detail-body">{detail.data.body}</p>}
    {detail.data && detail.data.details !== undefined && <pre className="ws-detail-body">{JSON.stringify(detail.data.details, null, 2)}</pre>}
  </Modal>;
}

export function Records({ resource, children }: { resource: Resource; children?: ReactNode }) {
  const { userId, permissions } = useWorkspace();
  const cache = useQueryClient();
  const [input, setInput] = useState<Values>({});
  const [filters, setFilters] = useState<Values>({});
  const { search, ...query } = filters;
  const records = useRows<Row>(withQuery(resource.path, query), search);
  const [edit, setEdit] = useState<{ action: Mutation; row: Row }>();
  const [details, setDetails] = useState<Row>();
  const [message, setMessage] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState<unknown>();
  const items = records.data?.pages.flatMap((page) => page.items) ?? [];
  const allows = (action: Mutation) => !action.permission || permissions.includes(action.permission);

  async function openAction(action: Mutation, row: Row) {
    setPrepareError(undefined);
    if (action.loadValues || (resource.detailPath && action.fields)) {
      setPreparing(true);
      try {
        const data = action.loadValues ? await action.loadValues(row) : await scopedApi<Row>(resource.detailPath!(row));
        setEdit({ action, row: { ...row, ...data } });
      } catch (error) { setPrepareError(error); }
      finally { setPreparing(false); }
    } else setEdit({ action, row });
  }

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    setFilters(Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value.trim()])));
  }

  return <>
    <SectionHeader title={resource.title} description={resource.description}>
      {resource.create && allows(resource.create) && <button className="ws-button ws-primary" onClick={() => setEdit({
        action: resource.create!, row: resource.create?.initialRow?.() ?? {},
      })}><Plus size={17} />{resource.create.label}</button>}
    </SectionHeader>
    {children}
    {message && <Notice>{message}</Notice>}
    {Boolean(prepareError) && <Notice error={prepareError} />}
    <section className="ws-panel">
      <div className="ws-table-tools">
        {resource.search || resource.filters?.length ? <form className="ws-filter" onSubmit={applyFilters}>
          {resource.search && <div className="ws-search"><Search size={17} /><input aria-label="Tìm trong danh sách" placeholder="Tìm trong danh sách…" value={input.search ?? ''} maxLength={120}
            onChange={(event) => setInput({ ...input, search: event.target.value })} /></div>}
          {resource.filters?.map((spec) => <WorkspaceField key={spec.name} spec={spec} values={input} onChange={(value) => setInput({ ...input, [spec.name]: value })} />)}
          <button className="ws-button"><Filter size={15} />Lọc</button>
          {Object.values(filters).some(Boolean) && <button className="ws-button" type="button" onClick={() => { setInput({}); setFilters({}); }}>Xóa bộ lọc</button>}
        </form> : <span>Danh sách</span>}
        <button className="ws-button ws-icon" aria-label="Làm mới danh sách" disabled={records.isFetching} onClick={() => void records.refetch()}><RefreshCw size={17} className={records.isFetching ? 'ws-spin' : ''} /></button>
      </div>
      {records.isError && <Notice error={records.error} retry={() => void records.refetch()} />}
      {records.isPending && <Notice><LoaderCircle size={17} className="ws-spin" />Đang tải dữ liệu…</Notice>}
      {!records.isPending && !records.isError && !items.length && <Blank>Chưa có dữ liệu phù hợp.</Blank>}
      {items.length > 0 && <div className="ws-table-scroll" tabIndex={0} aria-label={resource.title}><table className="ws-table">
        <thead><tr>{resource.columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}<th scope="col">Thao tác</th></tr></thead>
        <tbody>{items.map((row) => <tr key={text(row[resource.key ?? 'id'])}>
          {resource.columns.map((column) => <td key={column.key}><Cell row={row} column={column} /></td>)}
          <td><div className="ws-row-actions">
            <button className="ws-button" type="button" onClick={() => setDetails(row)}>Chi tiết <ArrowRight size={14} /></button>
            {resource.actions?.filter((action) => allows(action) && (!action.available || action.available(row)))
              .map((action) => <button key={action.label} className="ws-button" disabled={preparing} type="button" onClick={() => void openAction(action, row)}>{action.label}</button>)}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      <More has={records.hasNextPage} loading={records.isFetchingNextPage} load={() => void records.fetchNextPage()} />
    </section>
    {details && <Details row={details} resource={resource} close={() => setDetails(undefined)} />}
    {edit && <ActionDialog {...edit} dismiss={() => setEdit(undefined)} onSuccess={(value) => {
      setEdit(undefined);
      setMessage(value);
      void cache.invalidateQueries({ queryKey: ['workspace', userId] });
      void cache.invalidateQueries({ queryKey: ['access'] });
    }} />}
  </>;
}
