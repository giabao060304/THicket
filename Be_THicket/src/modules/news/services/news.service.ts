import { Injectable } from '@nestjs/common';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { NewsState } from '../../../common/enums/operations.enums';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { InlineNewsImageDto, ListNewsDto, NewsDto } from '../dtos/request/news.dto';
import { NewsRepository } from '../repositories/news.repository';
import { ImageAssetsService } from '../../media/image-assets.service';
import type { PreparedNewsImage } from '../inline-news-image';

@Injectable()
export class NewsService {
  constructor(private readonly repository: NewsRepository, private readonly images: ImageAssetsService) {}
  async list(query: ListNewsDto, publicOnly: boolean) {
    return toCursorPage(await this.repository.list(query, publicOnly), query.limit);
  }
  async publicArticle(slug: string) {
    const article = await this.repository.getBySlug(slug);
    if (!article) throw OperationsExceptions.newsNotFound();
    return article;
  }
  async get(id: string) {
    const article = await this.repository.get(id);
    if (!article) throw OperationsExceptions.newsNotFound();
    return article;
  }
  async create({ coverImage, inlineImages, ...body }: NewsDto, actorId: string) {
    if (body.slug === 'admin') throw OperationsExceptions.reservedNewsSlug();
    this.validateInlineImages(body.body, inlineImages, false);
    const [cover, placements] = await Promise.all([
      this.images.prepare('NEWS_COVER', coverImage, body.imageUrl), this.prepareInlineImages(inlineImages),
    ]);
    return this.repository.create(body, actorId, cover, placements).catch((error: unknown) => this.handle(error));
  }
  async update(id: string, { coverImage, inlineImages, ...body }: NewsDto) {
    if (body.slug === 'admin') throw OperationsExceptions.reservedNewsSlug();
    if ((await this.get(id)).status === NewsState.ARCHIVED) throw OperationsExceptions.newsArchived();
    this.validateInlineImages(body.body, inlineImages, true);
    const [cover, placements] = await Promise.all([
      this.images.prepare('NEWS_COVER', coverImage, body.imageUrl), this.prepareInlineImages(inlineImages),
    ]);
    return this.repository.update(id, body, cover, placements).catch((error: unknown) => this.handle(error));
  }
  private validateInlineImages(body: string, images: InlineNewsImageDto[] | undefined, editing: boolean) {
    const savedIds = new Set<string>();
    let previousOffset = 0;
    for (const image of images ?? []) {
      const startsLowSurrogate = /^[\uDC00-\uDFFF]/.test(body.slice(image.offset, image.offset + 1));
      if (image.offset < previousOffset || image.offset > body.length || startsLowSurrogate ||
          Boolean(image.id) === Boolean(image.upload) || (image.id && (!editing || savedIds.has(image.id)))) {
        throw OperationsExceptions.newsImagesInvalid();
      }
      if (image.id) savedIds.add(image.id);
      previousOffset = image.offset;
    }
  }
  private async prepareInlineImages(images?: InlineNewsImageDto[]): Promise<PreparedNewsImage[] | undefined> {
    if (!images) return undefined;
    return Promise.all(images.map(async ({ id, offset, caption, upload }) => {
      const placement = { offset, ...(caption?.trim() && { caption: caption.trim() }) };
      if (id) return { placement: { ...placement, id } };
      const change = await this.images.prepare('NEWS_INLINE', upload);
      if (!change.asset) throw OperationsExceptions.newsImagesInvalid();
      return { placement: { ...placement, id: change.asset.id }, upload: change };
    }));
  }
  status(id: string, status: NewsState, actorId: string, publishedAt?: Date) {
    return this.repository.changeStatus(id, status, actorId, publishedAt);
  }
  private handle(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw OperationsExceptions.duplicateSlug();
    if (isPrismaError(error, 'P2025')) throw OperationsExceptions.newsNotFound();
    throw error;
  }
}
