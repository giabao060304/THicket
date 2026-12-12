import type { ImageChange } from '../media/image-assets';

export type InlineNewsImage = { id: string; offset: number; caption?: string };

export type PreparedNewsImage = { placement: InlineNewsImage; upload?: ImageChange };
