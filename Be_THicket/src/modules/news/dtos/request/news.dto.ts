import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, IsUUID, Matches, MaxLength, Min, ValidateNested } from 'class-validator';
import { SearchPageDto } from '../../../../common/dtos/request/search-page.dto';
import { ImageUpload } from '../../../../common/decorators/image-upload.decorator';
import { NewsCategory, NewsState } from '../../../../common/enums/operations.enums';

export class InlineNewsImageDto {
  @IsInt()
  @Min(0)
  offset!: number;

  @IsOptional()
  @IsUUID('4')
  id?: string;

  @ImageUpload()
  upload?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  caption?: string;
}

export class NewsDto {
  @ImageUpload()
  coverImage?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => InlineNewsImageDto)
  inlineImages?: InlineNewsImageDto[];

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(120)
  slug!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50_000)
  body!: string;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  summary?: string | null;
  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl?: string | null;
  @IsEnum(NewsCategory)
  category!: NewsCategory;
  @IsBoolean()
  featured!: boolean;
}

export class PublishNewsDto {
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/T.*(?:Z|[+-]\d\d:\d\d)$/)
  publishedAt?: string;
}

export class ListNewsDto extends SearchPageDto {
  @IsOptional()
  @IsEnum(NewsCategory)
  category?: NewsCategory;
  @IsOptional()
  @IsEnum(NewsState)
  status?: NewsState;
  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  featured?: boolean;
}
