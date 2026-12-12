import { IsIn } from 'class-validator';
import { STAFF_ROLE_CODE } from '../../../../common/constants/system-roles';
import { RegisterDto } from '../../../auth/dtos/request/register.dto';

export class CreateStaffDto extends RegisterDto {
  @IsIn(['MANAGER', STAFF_ROLE_CODE])
  role!: string;
}
