import { IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { CreateVenueDto, UpdateVenueDto } from '../../../../common/dtos/request/venue.dto';
import { ImageUpload } from '../../../../common/decorators/image-upload.decorator';

export class CreateStadiumDto extends CreateVenueDto {
  @ImageUpload()
  stadiumImage?: string;

  @ImageUpload()
  layoutImage?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl?: string | null;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  layoutUrl?: string | null;
}

export class UpdateStadiumDto extends UpdateVenueDto {
  @ImageUpload()
  stadiumImage?: string;

  @ImageUpload()
  layoutImage?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl?: string | null;

  @IsOptional()
  @MaxLength(1000)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  layoutUrl?: string | null;
}
