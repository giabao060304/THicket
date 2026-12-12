import { queryOptions } from '@tanstack/react-query';
import { api } from './ticketing';

export type Access = { roles: string[]; permissions: string[]; shiftEndsAt?: string };

export const accessQuery = (userId?: string) => queryOptions({
  queryKey: ['access', userId] as const,
  queryFn: ({ signal }) => api<Access>('users/me/access', { session: true, signal }),
  enabled: Boolean(userId),
  staleTime: 15_000,
  refetchInterval: (query) => {
    const access = query.state.data;
    if (!access?.roles.includes('STAFF')) return false;
    return access.shiftEndsAt ? Math.max(1_000, Math.min(15_000, Date.parse(access.shiftEndsAt) - Date.now())) : 15_000;
  },
  retry: false,
});

export const roleNames: Record<string, string> = {
  ADMIN: 'Quản trị viên', MANAGER: 'Quản lý', STAFF: 'Nhân viên', CUSTOMER: 'Khách hàng',
};
