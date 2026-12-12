import { StaffShiftPeriod } from '../../common/enums/booking.enums';
import { OperationsExceptions } from '../../common/exceptions/operations.exceptions';
import type { ShiftDto } from './dtos/request/staff-assignment.dto';

const periodHours: Record<StaffShiftPeriod, readonly [string, string]> = {
  MORNING: ['08:00', '11:00'],
  AFTERNOON: ['13:00', '18:00'],
  EVENING: ['18:00', '23:00'],
};
const oneDay = 86_400_000;

function dayNumber(value: string): number {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw OperationsExceptions.shiftDatesInvalid();
  }
  return date.getTime();
}

export function resolveShiftSchedule({ startDate, endDate, period, startsAt, endsAt }: ShiftDto) {
  if (startDate || endDate || period) {
    if (!startDate || !endDate || !period || startsAt || endsAt) throw OperationsExceptions.shiftDatesInvalid();
    const first = dayNumber(startDate);
    const count = (dayNumber(endDate) - first) / oneDay + 1;
    if (count < 1 || count > 31) throw OperationsExceptions.shiftDatesInvalid();
    const [start, end] = periodHours[period];
    return Array.from({ length: count }, (_, index) => {
      const day = new Date(first + index * oneDay).toISOString().slice(0, 10);
      return { period, startsAt: new Date(`${day}T${start}:00+07:00`), endsAt: new Date(`${day}T${end}:00+07:00`) };
    });
  }
  const start = startsAt ? new Date(startsAt) : new Date(NaN);
  const end = endsAt ? new Date(endsAt) : new Date(NaN);
  if (!(start < end)) throw OperationsExceptions.shiftInvalid();
  return [{ period: null, startsAt: start, endsAt: end }];
}
