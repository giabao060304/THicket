import sharp from 'sharp';
import { ImageExceptions } from '../../common/exceptions/image.exceptions';
import type { ImageSlot, Prisma } from '../../generated/prisma/client';

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const imageSizes: Record<ImageSlot, number> = {
  TEAM_LOGO: 512, COMPETITION_LOGO: 512, AVATAR: 512,
  STADIUM_PHOTO: 1200, STADIUM_MAP: 1600, NEWS_COVER: 1200, NEWS_INLINE: 1200,
};

type StoredImage = { id: string; cloudinaryPublicId: string; slot: ImageSlot };
export type ImageChange = { slot: ImageSlot; url: string | null | undefined; asset?: StoredImage };
type ImageOwner = { teamId: string } | { competitionId: string } | { stadiumId: string } | { newsId: string } | { userId: string };

export async function normalizeImage(slot: ImageSlot, upload: string): Promise<Buffer> {
  const parts = /^data:image\/(png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(upload);
  if (!parts) throw ImageExceptions.invalid();
  const [, format, encoded] = parts;
  const image = Buffer.from(encoded, 'base64');
  const signatureMatches = format === 'png'
    ? image.subarray(0, 8).equals(pngSignature)
    : image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
  if (!signatureMatches || image.length > 240_000 || image.toString('base64') !== encoded) {
    throw ImageExceptions.invalid();
  }

  try {
    const size = imageSizes[slot];
    return await sharp(image, { limitInputPixels: size * size, failOn: 'warning' })
      .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    throw ImageExceptions.invalid();
  }
}

export function createImages(...changes: ImageChange[]) {
  const assets = changes.flatMap(({ asset }) => asset ? [asset] : []);
  return assets.length ? { images: { create: assets } } : {};
}

export async function replaceImages(tx: Prisma.TransactionClient, owner: ImageOwner, ...changes: ImageChange[]) {
  const slots = changes.filter(({ url }) => url !== undefined).map(({ slot }) => slot);
  if (!slots.length) return;
  await tx.imageAsset.deleteMany({ where: { ...owner, slot: { in: slots } } });
  const assets = changes.flatMap(({ asset }) => asset ? [{ ...asset, ...owner }] : []);
  if (assets.length) await tx.imageAsset.createMany({ data: assets });
}
