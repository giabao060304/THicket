export class RolePermissionResponseDto {
  readonly id!: string;
  readonly code!: string;

  static from({ id, code }: RolePermissionResponseDto): RolePermissionResponseDto {
    return { id, code };
  }
}
