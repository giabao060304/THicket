import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Workspace } from '@/components/workspace/workspace';
import '../workspace.css';

export const metadata: Metadata = { title: 'Tài khoản | THicket', robots: { index: false, follow: false } };

export default function AccountPage() {
  return <Suspense fallback={<p className="ws-route-loading" role="status">Đang mở tài khoản…</p>}><Workspace staff={false} /></Suspense>;
}
