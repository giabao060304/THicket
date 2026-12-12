import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUrl, Matches, MaxLength, ValidateIf } from 'class-validator';
import { ImageUpload } from '../../decorators/image-upload.decorator';

class CatalogDetailsDto {
  @ImageUpload()
  logoImage?: string;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  logoUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}

export class CreateCatalogDto extends CatalogDetailsDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @MaxLength(48)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/)
  code!: string;
}

export class UpdateCatalogDto extends CatalogDetailsDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @MaxLength(48)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/)
  code?: string;
}
