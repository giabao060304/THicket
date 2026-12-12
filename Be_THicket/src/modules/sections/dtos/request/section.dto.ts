import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { ActiveCatalogPageDto } from '../../../../common/dtos/request/active-catalog-page.dto';
import { CreateSubdivisionDto, UpdateSubdivisionDto } from '../../../../common/dtos/request/subdivision.dto';
import { SectionAudience } from '../../../../generated/prisma/client';

export class ListSectionsDto extends ActiveCatalogPageDto {
  @IsOptional()
  @IsUUID()
  stadiumId?: string;

  @IsOptional()
  @IsUUID()
  standId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SectionAudience)
  audience?: SectionAudience;

  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  priority?: boolean;
}

export class CreateSectionDto extends CreateSubdivisionDto {
  @IsUUID()
  standId!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SectionAudience)
  audience?: SectionAudience;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  priority?: boolean;
}

export class UpdateSectionDto extends UpdateSubdivisionDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(SectionAudience)
  audience?: SectionAudience;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  priority?: boolean;
}
