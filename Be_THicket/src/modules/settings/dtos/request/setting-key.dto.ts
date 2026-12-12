import { IsString, Matches, MaxLength } from 'class-validator';

export class SettingKeyDto {
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/)
  key!: string;
}
