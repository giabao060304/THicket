import type { Prisma } from '../../../../generated/prisma/client';

export const supportSelect = {
  id: true, customerId: true, orderId: true, ticketId: true, assignedTo: true,
  subject: true, category: true, status: true, resolution: true, createdAt: true, updatedAt: true,
} satisfies Prisma.SupportRequestSelect;

export const supportMessageSelect = {
  id: true, senderId: true, requestId: true, body: true, createdAt: true,
} satisfies Prisma.SupportMessageSelect;
