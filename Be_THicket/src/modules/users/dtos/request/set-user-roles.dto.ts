import { ArrayMaxSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetUserRolesDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique((id: unknown) => typeof id === 'string' ? id.toLowerCase() : id)
  @IsUUID(undefined, { each: true })
  roleIds!: string[];
}
