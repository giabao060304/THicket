import type { Prisma } from '../../../../generated/prisma/client';
import { matchDetailsSelect } from '../../../matches/dtos/response/match-response.dto';

export const staffAssignmentSelect = {
  id: true, userId: true, matchId: true, gateId: true, duty: true,
  period: true, startsAt: true, endsAt: true, clockedInAt: true, clockedOutAt: true,
  cancelledAt: true, createdAt: true, updatedAt: true,
} satisfies Prisma.StaffAssignmentSelect;

export const assignmentListSelect = {
  ...staffAssignmentSelect,
  user: { select: { fullName: true } },
  gate: { select: { code: true, name: true } },
  match: { select: matchDetailsSelect },
} satisfies Prisma.StaffAssignmentSelect;
