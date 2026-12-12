import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { NewsState } from '../../../common/enums/operations.enums';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { ListNewsDto, NewsDto, PublishNewsDto } from '../dtos/request/news.dto';
import { NewsService } from '../services/news.service';

const write = 'news:write';

@Controller('news')
@UsePipes(RequestValidationPipe)
export class NewsController {
  constructor(private readonly service: NewsService) {}

  @Get()
  publicList(@Query() query: ListNewsDto) { return this.service.list(query, true); }

  @Get('admin')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  admin(@Query() query: ListNewsDto) { return this.service.list(query, false); }

  @Get('admin/:id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  adminGet(@Param('id', ParseUUIDPipe) id: string) { return this.service.get(id); }

  @Get(':slug')
  get(@Param('slug') slug: string) { return this.service.publicArticle(slug); }

  @Post()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  create(@Body() body: NewsDto, @Req() request: AuthenticatedRequest) { return this.service.create(body, request.actorId); }

  @Put(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: NewsDto) { return this.service.update(id, body); }

  @Patch(':id/publish')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  publish(@Param('id', ParseUUIDPipe) id: string, @Body() body: PublishNewsDto, @Req() request: AuthenticatedRequest) {
    return this.service.status(id, NewsState.PUBLISHED, request.actorId, body.publishedAt ? new Date(body.publishedAt) : new Date());
  }

  @Patch(':id/hide')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  hide(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.status(id, NewsState.HIDDEN, request.actorId);
  }

  @Delete(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    await this.service.status(id, NewsState.ARCHIVED, request.actorId);
  }
}
