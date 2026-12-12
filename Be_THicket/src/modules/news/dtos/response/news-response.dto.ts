import type { Prisma } from '../../../../generated/prisma/client';

export const newsSummarySelect = {
  id: true, title: true, slug: true, summary: true, imageUrl: true, category: true,
  featured: true, status: true, publishedAt: true, createdAt: true, updatedAt: true,
} satisfies Prisma.NewsSelect;

export const newsDetailSelect = { ...newsSummarySelect, body: true, inlineImages: true } satisfies Prisma.NewsSelect;
