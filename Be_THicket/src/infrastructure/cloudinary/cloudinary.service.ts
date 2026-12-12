import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { ImageExceptions } from '../../common/exceptions/image.exceptions';
import { getCloudinaryConfig } from '../../config/cloudinary.config';

const deliveryType = 'authenticated';
const requestTimeoutMs = 10_000;

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly config = getCloudinaryConfig();

  constructor() {
    if (this.config) {
      cloudinary.config({
        cloud_name: this.config.cloudName,
        api_key: this.config.apiKey,
        api_secret: this.config.apiSecret,
        secure: true,
      });
    }
  }

  get enabled() {
    return this.config !== undefined;
  }

  publicId(slot: string, id: string) {
    if (!this.config) throw ImageExceptions.storageNotConfigured();
    return `${this.config.folder}/${slot.toLowerCase()}/${id}`;
  }

  async upload(publicId: string, image: Buffer) {
    if (!this.enabled) throw ImageExceptions.storageNotConfigured();
    try {
      const result = await cloudinary.uploader.upload(`data:image/webp;base64,${image.toString('base64')}`, {
        public_id: publicId,
        resource_type: 'image',
        type: deliveryType,
        overwrite: false,
        timeout: requestTimeoutMs,
      });
      if (result.public_id === publicId && result.format === 'webp') return;
    } catch {
      this.logger.warn('Cloudinary image upload failed');
      throw ImageExceptions.storageUnavailable();
    }
    this.logger.warn('Cloudinary returned unexpected image metadata');
    throw ImageExceptions.storageUnavailable();
  }

  async open(publicId: string): Promise<Readable> {
    if (!this.enabled) throw ImageExceptions.storageNotConfigured();
    try {
      const signedUrl = cloudinary.url(publicId, {
        type: deliveryType, resource_type: 'image', format: 'webp', sign_url: true, secure: true,
      });
      const response = await fetch(signedUrl, { redirect: 'error', signal: AbortSignal.timeout(requestTimeoutMs) });
      const contentType = response.headers.get('content-type')?.split(';', 1)[0];
      if (response.ok && response.body && contentType === 'image/webp') {
        return Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      }
      await response.body?.cancel();
    } catch {
      this.logger.warn('Cloudinary image delivery failed');
      throw ImageExceptions.storageUnavailable();
    }
    this.logger.warn('Cloudinary did not return an image');
    throw ImageExceptions.storageUnavailable();
  }

  async destroy(publicId: string): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      const options = {
        resource_type: 'image', type: deliveryType, invalidate: true, timeout: requestTimeoutMs,
      } as const;
      const { result } = await cloudinary.uploader.destroy(publicId, options);
      if (result === 'ok' || result === 'not found') return true;
    } catch {
      // The cleanup job retries after its lease expires.
    }
    this.logger.warn('Cloudinary image cleanup will be retried');
    return false;
  }
}
