import type { Prisma } from '../../../../generated/prisma/client';

export const notificationSelect = { id: true, title: true, body: true, readAt: true, createdAt: true } satisfies Prisma.NotificationSelect;
