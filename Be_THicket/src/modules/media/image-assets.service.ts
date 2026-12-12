import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import type { ImageSlot } from '../../generated/prisma/client';
import { CloudinaryService } from '../../infrastructure/cloudinary/cloudinary.service';
import { normalizeImage, type ImageChange } from './image-assets';

@Injectable()
export class ImageAssetsService {
  constructor(private readonly prisma: PrismaService, private readonly cloudinary: CloudinaryService) {}

  async prepare(slot: ImageSlot, upload: string | null | undefined, url?: string | null): Promise<ImageChange> {
    if (upload == null) return { slot, url };

    const id = randomUUID();
    const publicId = this.cloudinary.publicId(slot, id);
    const image = await normalizeImage(slot, upload);

    // The asset insert cancels this job in the same transaction as the owner update.
    await this.prisma.imageCleanupJob.create({
      data: { publicId, availableAt: new Date(Date.now() + 60 * 60 * 1000) },
    });
    await this.cloudinary.upload(publicId, image);
    return { slot, url: `/api/media/${id}`, asset: { id, slot, cloudinaryPublicId: publicId } };
  }
}
