import { queryOptions } from '@tanstack/react-query';
import { api, ApiError } from './ticketing';
import type { User } from './ticketing';

export const currentUserQuery = queryOptions({
  queryKey: ['session', 'user'] as const,
  async queryFn({ signal }) {
    try {
      return await api<User>('users/me', { session: true, signal });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: 30_000,
  retry: false,
});
