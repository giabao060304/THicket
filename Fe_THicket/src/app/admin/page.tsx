import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Workspace } from '@/components/workspace/workspace';
import '../workspace.css';

export const metadata: Metadata = { title: 'Điều hành | THicket', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <Suspense fallback={<p className="ws-route-loading" role="status">Đang mở khu điều hành…</p>}><Workspace staff /></Suspense>;
}
