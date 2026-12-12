import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CloudinaryService } from '../../infrastructure/cloudinary/cloudinary.service';

const intervalMs = 60_000;
const retryDelayMs = 5 * intervalMs;

@Injectable()
export class ImageCleanupService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ImageCleanupService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly cloudinary: CloudinaryService) {}

  onApplicationBootstrap() {
    if (!this.cloudinary.enabled) return;
    this.timer = setInterval(() => void this.cleanup(), intervalMs);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async cleanup() {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date();
      const jobs = await this.prisma.imageCleanupJob.findMany({
        where: { availableAt: { lte: now } }, orderBy: { availableAt: 'asc' }, take: 10,
      });
      for (const { publicId } of jobs) {
        const { count } = await this.prisma.imageCleanupJob.updateMany({
          where: { publicId, availableAt: { lte: now } },
          data: { availableAt: new Date(Date.now() + retryDelayMs) },
        });
        if (count && await this.cloudinary.destroy(publicId)) {
          await this.prisma.imageCleanupJob.deleteMany({ where: { publicId } });
        }
      }
    } catch {
      this.logger.warn('Could not process image cleanup jobs');
    } finally {
      this.running = false;
    }
  }
}
