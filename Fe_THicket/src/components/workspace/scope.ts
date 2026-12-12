import { createContext, useContext } from 'react';
import type { Access } from '@/lib/access';

export const WorkspaceScope = createContext<Access & { userId: string }>({ userId: '', roles: [], permissions: [] });
export const useWorkspace = () => useContext(WorkspaceScope);
