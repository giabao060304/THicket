import { IsIn } from 'class-validator';
import { MANAGED_USER_STATUSES, type ManagedUserStatus } from '../../../../common/types/user-status.type';

export class UpdateUserStatusDto {
  @IsIn(MANAGED_USER_STATUSES)
  status!: ManagedUserStatus;
}
