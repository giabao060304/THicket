export class UserRoleResponseDto {
  static from({ id, code }: { id: string; code: string }) {
    return { id, code };
  }
}
