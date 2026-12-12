import type { CursorPageResponseDto } from '../dtos/response/cursor-page-response.dto';

export function toCursorPage<T extends { id: string }>(rows: T[], limit: number): CursorPageResponseDto<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}
