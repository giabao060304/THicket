export class RoleResponseDto {
  readonly id!: string;
  readonly code!: string;
  readonly createdAt!: Date;
  readonly updatedAt!: Date;

  static from({ id, code, createdAt, updatedAt }: RoleResponseDto): RoleResponseDto {
    return { id, code, createdAt, updatedAt };
  }
}
