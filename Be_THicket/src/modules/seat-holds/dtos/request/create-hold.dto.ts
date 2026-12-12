import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreateHoldDto {
  @IsUUID()
  matchId!: string;

  @IsUUID()
  sectionId!: string;

  @IsUUID()
  ticketTypeId!: string;

  @IsInt()
  @Min(1)
  @Max(6)
  quantity!: number;
}

export class CreateCounterHoldDto extends CreateHoldDto {
  @IsOptional()
  @IsUUID()
  customerId?: string;
}
