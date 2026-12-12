import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CreateCatalogDto, UpdateCatalogDto } from '../../../../common/dtos/request/catalog.dto';

export class CreateTeamDto extends CreateCatalogDto {
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  shortName?: string | null;

  @IsOptional()
  @IsUUID()
  homeStadiumId?: string | null;
}

export class UpdateTeamDto extends UpdateCatalogDto {
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  shortName?: string | null;

  @IsOptional()
  @IsUUID()
  homeStadiumId?: string | null;
}
