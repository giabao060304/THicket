'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, CircleAlert, DoorOpen, QrCode } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/ticketing';
import { dateText, matchName } from './data';
import { Blank, More, Notice, SectionHeader, useRows } from './records';
import { useWorkspace } from './scope';
import { inShift, useClock, type Shift } from './shift-timing';
const reasons: Record<string, string> = {
  INVALID_TICKET: 'Mã vé không hợp lệ', WRONG_MATCH: 'Vé thuộc trận đấu khác', WRONG_GATE: 'Vé dành cho cổng khác',
  OUTSIDE_WINDOW: 'Ngoài thời gian soát vé', ALREADY_USED: 'Vé đã được sử dụng', TICKET_UNAVAILABLE: 'Vé hiện không thể sử dụng',
};

function CameraScanner({ onRead, stop }: { onRead: (value: string) => void; stop: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ onRead });
  const [error, setError] = useState('');
  useEffect(() => { handlers.current.onRead = onRead; }, [onRead]);
  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | undefined;
    let frame: number | undefined;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia || !context) {
        setError('Trình duyệt cần quyền camera trên HTTPS hoặc localhost. Bạn có thể nhập mã vé.');
        return;
      }
      try {
        const decode = (await import('jsqr')).default;
        if (disposed) return;
        const camera = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        if (disposed || !video.current) { camera.getTracks().forEach((track) => track.stop()); return; }
        stream = camera;
        const element = video.current;
        element.srcObject = stream;
        await element.play();
        let last = 0;
        function scan(now: number) {
          if (disposed) return;
          if (context && now - last > 140 && element.videoWidth && element.videoHeight) {
            last = now;
            const size = Math.min(element.videoWidth, element.videoHeight);
            const output = Math.min(size, 640);
            canvas.width = output; canvas.height = output;
            context.drawImage(element, (element.videoWidth - size) / 2, (element.videoHeight - size) / 2, size, size, 0, 0, output, output);
            const pixels = context.getImageData(0, 0, output, output);
            const match = decode(pixels.data, output, output, { inversionAttempts: 'dontInvert' });
            if (match && /^THICKET:/i.test(match.data)) { handlers.current.onRead(match.data); return; }
          }
          frame = requestAnimationFrame(scan);
        }
        if (!disposed) frame = requestAnimationFrame(scan);
      } catch {
        stream?.getTracks().forEach((track) => track.stop());
        if (!disposed) setError('Không mở được camera. Hãy kiểm tra quyền truy cập hoặc nhập mã vé.');
      }
    }
    void start();
    return () => {
      disposed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  return <div className="ws-camera">
    <video ref={video} muted playsInline aria-label="Camera quét mã QR" />
    {error && <p role="alert">{error}</p>}
    <button type="button" className="ws-button" onClick={stop}>Tắt camera</button>
  </div>;
}

export function CheckIn() {
  const { userId } = useWorkspace();
  const cache = useQueryClient();
  const now = useClock();
  const shifts = useRows<Shift>('staff-assignments/me?duty=CHECK_IN&upcoming=true');
  const valid = shifts.data?.pages.flatMap((page) => page.items)
    .filter((shift) => shift.gateId && shift.startsAt && shift.endsAt && inShift(shift, now)) ?? [];
  const [shiftId, setShift] = useState('');
  const shift = valid.find((item) => item.id === shiftId) ?? (valid.length === 1 ? valid[0] : undefined);
  const [credential, setCredential] = useState('');
  const [camera, setCamera] = useState(false);
  const entry = useRef<HTMLInputElement>(null);
  const check = useMutation({
    mutationFn: ({ shift, credential }: { shift: Shift; credential: string }) => api<{ success: boolean; reason: string | null }>('check-ins', {
      method: 'POST', session: true, body: { matchId: shift.matchId, gateId: shift.gateId, credential },
    }),
    onSuccess: () => {
      setCredential('');
      entry.current?.focus();
      void cache.invalidateQueries({ queryKey: ['workspace', userId] });
    },
  });
  return <>
    <SectionHeader title="Soát vé tại cổng" description="Chọn ca đang làm và xác nhận vé của khán giả." />
    {shifts.isPending && <Notice>Đang tải ca soát vé…</Notice>}
    {shifts.isError && <Notice error={shifts.error} retry={() => void shifts.refetch()} />}
    {!shifts.isPending && !shifts.isError && !valid.length && <Blank>Chưa có ca soát vé đang diễn ra.</Blank>}
    <More has={shifts.hasNextPage} loading={shifts.isFetchingNextPage} load={() => void shifts.fetchNextPage()} />
    {valid.length > 0 && <div className="ws-checkin-grid">
      <form className="ws-panel ws-pad ws-checkin-form" onSubmit={(event) => {
        event.preventDefault();
        if (shift && credential.trim() && !check.isPending) { setCamera(false); check.mutate({ shift, credential: credential.trim() }); }
      }}>
        <div className="ws-panel-title"><span className="ws-icon-tile"><DoorOpen size={21} /></span><h2>Cổng làm việc</h2></div>
        <label className="ws-field">Ca soát vé<select required value={shift?.id ?? ''} onChange={(event) => {
          setShift(event.target.value); check.reset(); setCredential(''); setCamera(false);
        }}>
          <option value="">Chọn trận và cổng</option>
          {valid.map((item) => <option key={item.id} value={item.id}>{matchName(item.match)} · Cổng {item.gate?.code}</option>)}
        </select></label>
        {shift?.endsAt && <p className="ws-muted">Ca kết thúc lúc {dateText(shift.endsAt)}.</p>}
        <label className="ws-field">Mã vé hoặc nội dung QR
          <input ref={entry} required autoComplete="off" maxLength={256} placeholder="Nhập hoặc quét mã vé" disabled={!shift || check.isPending} value={credential}
            onChange={(event) => setCredential(event.target.value)} />
        </label>
        <div className="ws-actions">
          <button type="button" className="ws-button" disabled={!shift || check.isPending} onClick={() => setCamera(!camera)}><Camera size={17} />{camera ? 'Ẩn camera' : 'Mở camera'}</button>
          <button className="ws-button ws-primary" disabled={!shift || !credential.trim() || check.isPending}><QrCode size={17} />{check.isPending ? 'Đang xác nhận…' : 'Xác nhận vé'}</button>
        </div>
        {shift && camera && <CameraScanner stop={() => setCamera(false)} onRead={(value) => { setCredential(value); setCamera(false); entry.current?.focus(); }} />}
      </form>
      <aside className="ws-panel ws-pad ws-scan-result" aria-live="polite">
        {check.isError ? <Notice error={check.error} /> : check.data ? <>
          <div className={'ws-scan-symbol ' + (check.data.success ? 'ws-valid' : 'ws-invalid')}>{check.data.success ? <CheckCircle2 /> : <CircleAlert />}</div>
          <h2>{check.data.success ? 'Cho phép vào sân' : reasons[check.data.reason ?? ''] ?? 'Vé không hợp lệ'}</h2>
          <p>{check.data.success ? 'Đã ghi nhận lượt vào sân.' : 'Kiểm tra vé hoặc hướng dẫn khách đến đúng cổng.'}</p>
        </> : <><div className="ws-scan-symbol"><QrCode /></div><h2>Kết quả xác nhận</h2><p>Quét hoặc nhập mã vé để bắt đầu.</p></>}
      </aside>
    </div>}
  </>;
}
