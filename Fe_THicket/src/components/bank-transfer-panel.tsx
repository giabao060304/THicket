'use client';

import { useQuery } from '@tanstack/react-query';
import { Copy, QrCode, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, money } from '@/lib/ticketing';
import type { BankTransfer, Order, TransferPreview } from '@/lib/ticketing';

export function BankTransferPanel({ transfer, onConfirmed }: {
  transfer: BankTransfer | TransferPreview; onConfirmed: () => void;
}) {
  const order = 'orderId' in transfer ? transfer : null;
  const [copied, setCopied] = useState('');
  const [now, setNow] = useState(Date.now);
  const expired = !!order && Date.parse(order.expiresAt) <= now;
  const status = useQuery({
    queryKey: ['order-payment', order?.orderId],
    queryFn: ({ signal }) => api<Order>('orders/' + order!.orderId, { session: true, signal }),
    enabled: !!order,
    retry: false,
    refetchInterval: (query) => order && !expired && (!query.state.data || query.state.data.status === 'PENDING_PAYMENT') ? 5000 : false,
  });
  const confirmed = status.data?.status === 'CONFIRMED';
  const inactive = expired || !!status.data && !['PENDING_PAYMENT', 'CONFIRMED'].includes(status.data.status);
  useEffect(() => {
    if (!order) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order]);
  useEffect(() => { if (confirmed) onConfirmed(); }, [confirmed, onConfirmed]);

  async function copy(value: string, field: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied('Đã sao chép ' + field + '.');
    } catch {
      setCopied('Bạn có thể bôi đen và sao chép ' + field + '.');
    }
  }

  return <section className="bank-transfer" aria-label={order ? 'Thanh toán VietQR TPBank' : 'Xem thử thanh toán QR'}>
    <h4><QrCode size={18} />{order ? 'Thanh toán VietQR · TPBank' : 'Xem thử thanh toán QR'}</h4>
    {inactive && !confirmed ? <p className="form-alert error" role="status">Đơn đã hết hạn hoặc bị hủy. Nếu đã chuyển khoản, hãy liên hệ hỗ trợ với mã đơn {order?.orderCode}.</p> : <>
      {!order && <p className="payment-demo-label">Mã minh họa · không chuyển tiền</p>}
      {transfer.qrDataUrl.startsWith('data:image/png;base64,') &&
        <img width={190} height={190} className="bank-qr" src={transfer.qrDataUrl} alt={order ? 'Mã VietQR chuyển khoản TPBank' : 'Mã QR minh họa'} />}
      <dl>
        <div><dt>Số tiền</dt><dd>{money(transfer.amount)}</dd></div>
        {order && <>
          {order.accountName && <div><dt>Chủ tài khoản</dt><dd>{order.accountName}</dd></div>}
          <div><dt>Số tài khoản</dt><dd>{order.accountNumber}
            <button type="button" className="transfer-copy" aria-label="Sao chép số tài khoản" onClick={() => void copy(order.accountNumber, 'số tài khoản')}><Copy size={14} /></button>
          </dd></div>
          <div><dt>Nội dung</dt><dd>{order.content}
            <button type="button" className="transfer-copy" aria-label="Sao chép nội dung chuyển khoản" onClick={() => void copy(order.content, 'nội dung chuyển khoản')}><Copy size={14} /></button>
          </dd></div>
        </>}
      </dl>
      {order && <p role="status">Chờ đối soát sao kê. Vé sẽ được phát hành sau khi giao dịch được xác nhận.</p>}
      {copied && <p role="status">{copied}</p>}
    </>}
    {order && <button className="quiet-button" type="button" disabled={status.isFetching} onClick={() => void status.refetch()}><RefreshCw size={14} /> Kiểm tra thanh toán</button>}
    {status.isError && <p className="form-alert error" role="alert">Chưa kiểm tra được trạng thái đơn. Vui lòng thử lại.</p>}
  </section>;
}
