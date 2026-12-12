import { IsDateString, IsEnum, IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { CursorPageDto } from '../../../../common/dtos/request/cursor-page.dto';
import { StaffDuty, StaffShiftPeriod } from '../../../../common/enums/booking.enums';

export class ShiftDto {
  @IsUUID()
  userId!: string;

  @IsEnum(StaffDuty)
  duty!: StaffDuty;

  @IsOptional()
  @IsUUID()
  gateId?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  startsAt?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  endsAt?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsOptional()
  @IsEnum(StaffShiftPeriod)
  period?: StaffShiftPeriod;
}

export class CreateAssignmentDto extends ShiftDto {
  @IsUUID()
  matchId!: string;
}

export class ListAssignmentsDto extends CursorPageDto {
  @IsOptional()
  @IsUUID()
  matchId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsEnum(StaffDuty)
  duty?: StaffDuty;

  @IsOptional()
  @IsIn(['true'])
  upcoming?: 'true';
}
