export interface CursorPageResponseDto<T> {
  items: T[];
  nextCursor: string | null;
}
