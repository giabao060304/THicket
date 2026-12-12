import { Controller, Get, Header, Param, ParseUUIDPipe, StreamableFile, UseGuards } from '@nestjs/common';
import { RequireAnyPermission } from '../../common/decorators/require-any-permission.decorator';
import { NewsState } from '../../common/enums/operations.enums';
import { ImageExceptions } from '../../common/exceptions/image.exceptions';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { CloudinaryService } from '../../infrastructure/cloudinary/cloudinary.service';

@Controller()
export class MediaController {
  constructor(private readonly prisma: PrismaService, private readonly cloudinary: CloudinaryService) {}

  @Get('media/:id')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'public, max-age=60')
  publicImage(@Param('id', ParseUUIDPipe) id: string) {
    return this.read({
      id, OR: [
        { slot: { in: ['TEAM_LOGO', 'COMPETITION_LOGO', 'STADIUM_PHOTO', 'STADIUM_MAP'] } },
        { slot: 'AVATAR', user: { deletedAt: null } },
        { slot: { in: ['NEWS_COVER', 'NEWS_INLINE'] }, news: { status: NewsState.PUBLISHED, publishedAt: { lte: new Date() } } },
      ],
    });
  }

  @Get('media/preview/:id')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['news:write'])
  preview(@Param('id', ParseUUIDPipe) id: string) {
    return this.read({ id, slot: { in: ['NEWS_COVER', 'NEWS_INLINE'] } });
  }

  @Get('team-logos/:id')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'public, max-age=86400, immutable')
  legacyTeamLogo(@Param('id', ParseUUIDPipe) id: string) {
    return this.read({ id, slot: 'TEAM_LOGO' });
  }

  private async read(where: Prisma.ImageAssetWhereUniqueInput) {
    const asset = await this.prisma.imageAsset.findUnique({ where, select: { image: true, cloudinaryPublicId: true } });
    if (!asset) throw ImageExceptions.notFound();
    if (asset.image) return new StreamableFile(Buffer.from(asset.image), { type: 'image/webp' });
    if (!asset.cloudinaryPublicId) throw ImageExceptions.notFound();
    return new StreamableFile(await this.cloudinary.open(asset.cloudinaryPublicId), { type: 'image/webp' });
  }
}
