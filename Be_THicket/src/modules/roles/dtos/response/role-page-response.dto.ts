import type { RoleResponseDto } from './role-response.dto';

export class RolePageResponseDto {
  readonly items!: RoleResponseDto[];
  readonly nextCursor!: string | null;
}
