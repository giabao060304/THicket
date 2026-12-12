import type { Prisma } from '../../generated/prisma/client';
import { OPERATIONS_MANAGER_ROLES, STAFF_ROLE_CODE } from '../constants/system-roles';
import { StaffDuty } from '../enums/booking.enums';

export const STAFF_WORKSPACE_PERMISSION = 'staff:workspace';

const dutyPermissions: Record<StaffDuty, readonly string[]> = {
  [StaffDuty.TICKET_SALES]: ['sales:counter'],
  [StaffDuty.CHECK_IN]: ['check-ins:write'],
  [StaffDuty.SUPPORT]: ['support:work', 'refunds:request-on-behalf'],
};

export function permissionsForDuties(duties: readonly string[]): string[] {
  return Object.values(StaffDuty).filter((duty) => duties.includes(duty)).flatMap((duty) => dutyPermissions[duty]);
}

export function dutiesForPermissions(codes: readonly string[]): StaffDuty[] {
  return Object.values(StaffDuty).filter((duty) => dutyPermissions[duty].some((permission) => codes.includes(permission)));
}

export function scheduledShift(now: Date): Prisma.StaffAssignmentWhereInput {
  return { cancelledAt: null, startsAt: { lte: now }, endsAt: { gt: now } };
}

export function activeShift(now: Date): Prisma.StaffAssignmentWhereInput {
  return { ...scheduledShift(now), clockedInAt: { lte: now }, clockedOutAt: null };
}

export function counterWorkScope(actorId: string, now = new Date()): Prisma.OrderWhereInput {
  const shift = { ...activeShift(now), duty: StaffDuty.TICKET_SALES, userId: actorId };
  const staff = { status: 'ACTIVE', deletedAt: null };
  return {
    staffId: actorId,
    OR: [
      { staff: { ...staff, userRolesByUser: { some: { role: { code: { in: OPERATIONS_MANAGER_ROLES } } } } } },
      {
        staff: { ...staff, userRolesByUser: { some: { role: { code: STAFF_ROLE_CODE } } } },
        match: { staffAssignmentsByMatch: { some: shift } },
      },
    ],
  };
}

export function supportWorkScope(actorId: string, now = new Date()): Prisma.SupportRequestWhereInput {
  const shift = { ...activeShift(now), duty: StaffDuty.SUPPORT, userId: actorId };
  const assignee = { status: 'ACTIVE', deletedAt: null };
  return {
    assignedTo: actorId,
    OR: [
      { assignee: { ...assignee, userRolesByUser: { some: { role: { code: { in: OPERATIONS_MANAGER_ROLES } } } } } },
      {
        assignee: { ...assignee, userRolesByUser: { some: { role: { code: STAFF_ROLE_CODE } } } },
        OR: [
          { order: { match: { staffAssignmentsByMatch: { some: shift } } } },
          { orderId: null, assignee: { staffAssignmentsByUser: { some: shift } } },
        ],
      },
    ],
  };
}
