import { Injectable } from '@nestjs/common';
import { NewsState } from '../../../common/enums/operations.enums';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { escapeSearch } from '../../../common/utils/escape-search';
import { PrismaService } from '../../../database/prisma.service';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { createImages, replaceImages, type ImageChange } from '../../media/image-assets';
import type { ListNewsDto, NewsDto } from '../dtos/request/news.dto';
import { newsDetailSelect, newsSummarySelect } from '../dtos/response/news-response.dto';
import type { PreparedNewsImage } from '../inline-news-image';

type NewsFields = Omit<NewsDto, 'coverImage' | 'inlineImages'>;

@Injectable()
export class NewsRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService) {}

  list(query: ListNewsDto, publicOnly: boolean) {
    const search = escapeSearch(query.search);
    return this.prisma.news.findMany({
      where: {
        category: query.category, featured: query.featured,
        status: publicOnly ? NewsState.PUBLISHED : query.status ?? { not: NewsState.ARCHIVED },
        publishedAt: publicOnly ? { lte: new Date() } : undefined,
        OR: search ? [{ title: { contains: search, mode: 'insensitive' } },
          { summary: { contains: search, mode: 'insensitive' } }] : undefined,
      },
      orderBy: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
      cursor: query.cursor ? { id: query.cursor } : undefined, skip: query.cursor ? 1 : 0,
      take: query.limit + 1, select: newsSummarySelect,
    });
  }

  getBySlug(slug: string) {
    return this.prisma.news.findUnique({
      where: { slug, status: NewsState.PUBLISHED, publishedAt: { lte: new Date() } },
      select: newsDetailSelect,
    });
  }

  get(id: string) { return this.prisma.news.findUnique({ where: { id }, select: newsDetailSelect }); }

  create(body: NewsFields, authorId: string, cover: ImageChange, inline?: PreparedNewsImage[]) {
    return this.prisma.news.create({
      data: {
        ...body, authorId, imageUrl: cover.url, inlineImages: inline?.map(({ placement }) => placement),
        ...createImages(cover, ...(inline ?? []).flatMap(({ upload }) => upload ? [upload] : [])),
      }, select: newsDetailSelect,
    });
  }

  update(id: string, body: NewsFields, cover: ImageChange, inline?: PreparedNewsImage[]) {
    const where = { id, status: { not: NewsState.ARCHIVED } };
    if (cover.url === undefined && !inline) return this.prisma.news.update({ where, data: body, select: newsDetailSelect });
    return this.prisma.$transaction(async (tx) => {
      const news = await tx.news.update({ where, data: { ...body, imageUrl: cover.url,
        inlineImages: inline?.map(({ placement }) => placement) }, select: newsDetailSelect });
      await replaceImages(tx, { newsId: id }, cover);
      if (inline) {
        const owner = { newsId: id, slot: 'NEWS_INLINE' as const };
        const retainedIds = inline.filter(({ upload }) => !upload).map(({ placement }) => placement.id);
        if (retainedIds.length && await tx.imageAsset.count({ where: { ...owner, id: { in: retainedIds } } }) !== retainedIds.length) {
          throw OperationsExceptions.newsImagesInvalid();
        }
        await tx.imageAsset.deleteMany({ where: { ...owner, ...(retainedIds.length && { id: { notIn: retainedIds } }) } });
        const uploads = inline.flatMap(({ upload }) => upload?.asset ? [{ ...upload.asset, newsId: id }] : []);
        if (uploads.length) await tx.imageAsset.createMany({ data: uploads });
      }
      return news;
    }, { timeout: 12_000 });
  }

  changeStatus(id: string, status: NewsState, actorId: string, publishedAt?: Date) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM news WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
      const previous = await tx.news.findUnique({ where: { id }, select: { status: true } });
      if (!previous) throw OperationsExceptions.newsNotFound();
      if (previous.status === NewsState.ARCHIVED && status !== NewsState.ARCHIVED) throw OperationsExceptions.newsArchived();
      const item = await tx.news.update({ where: { id }, data: { status, publishedAt }, select: newsDetailSelect });
      await this.audit.record(tx, { actorId, action: 'NEWS_STATUS_CHANGED', entityType: 'news', entityId: id,
        details: { before: previous.status, after: status } });
      return item;
    });
  }
}
