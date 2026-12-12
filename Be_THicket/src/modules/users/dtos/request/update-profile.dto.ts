import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUrl, Matches, MaxLength, ValidateIf } from 'class-validator';
import { ImageUpload } from '../../../../common/decorators/image-upload.decorator';

export class UpdateProfileDto {
  @ImageUpload()
  avatarImage?: string;

  @ValidateIf((dto: UpdateProfileDto) => dto.fullName !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ()-]{5,25}$/)
  phone?: string | null;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  avatarUrl?: string | null;
}
