import { IsEnum, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { ActiveCatalogPageDto } from '../../../../common/dtos/request/active-catalog-page.dto';
import { CreateSubdivisionDto, UpdateSubdivisionDto } from '../../../../common/dtos/request/subdivision.dto';
import { StandKind } from '../../../../generated/prisma/client';

export class ListStandsDto extends ActiveCatalogPageDto {
  @IsOptional()
  @IsUUID()
  stadiumId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(StandKind)
  kind?: StandKind;
}

export class CreateStandDto extends CreateSubdivisionDto {
  @IsUUID()
  stadiumId!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(StandKind)
  kind?: StandKind;
}

export class UpdateStandDto extends UpdateSubdivisionDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(StandKind)
  kind?: StandKind;
}
