import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateRoleDto {
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/)
  code!: string;
}
