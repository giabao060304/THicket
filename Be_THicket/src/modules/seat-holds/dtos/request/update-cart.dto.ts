import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsInt, IsOptional, IsUUID, Max, Min, ValidateNested } from 'class-validator';

export class CartLineDto {
  @IsUUID()
  sectionId!: string;

  @IsUUID()
  ticketTypeId!: string;

  @IsInt()
  @Min(1)
  @Max(6)
  quantity!: number;
}

export class UpdateCartDto {
  @IsOptional()
  @IsUUID()
  holdId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  version?: number;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CartLineDto)
  lines!: CartLineDto[];
}
