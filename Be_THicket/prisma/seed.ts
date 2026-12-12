const { PrismaService } = require('../dist/database/prisma.service');
const { loadEnvironment } = require('../dist/config/environment');
const { SYSTEM_ROLE_CODES } = require('../dist/common/constants/system-roles');
const { STAFF_WORKSPACE_PERMISSION } = require('../dist/common/utils/staff-access');

loadEnvironment();

const adminPermissionCodes = [
  'users:read', 'users:write', 'roles:read', 'roles:write',
  'settings:read', 'settings:write', 'audit-logs:read',
  STAFF_WORKSPACE_PERMISSION,
];
const catalogPermissionCodes = [
  'teams:read', 'teams:write',
  'competitions:read', 'competitions:write',
  'seasons:read', 'seasons:write',
  'stadiums:read', 'stadiums:write',
  'stands:read', 'stands:write',
  'sections:read', 'sections:write',
  'seats:read', 'seats:write',
];
const salesPermissionCodes = [
  'matches:write', 'match-seats:write',
  'sales:counter', 'orders:read', 'payments:read', 'payments:reconcile',
  'promotions:read', 'promotions:write',
];
const operationsPermissionCodes = [
  'staff-assignments:read', 'staff-assignments:write', 'check-ins:read', 'check-ins:write',
  'refunds:read', 'refunds:manage', 'refunds:request-on-behalf', 'notifications:write',
  'support:work', 'support:manage', 'news:write', 'reports:read',
];
const allPermissionCodes = [...adminPermissionCodes, ...catalogPermissionCodes, ...salesPermissionCodes, ...operationsPermissionCodes];
const managerPermissionCodes = [...catalogPermissionCodes, ...salesPermissionCodes, ...operationsPermissionCodes];
const roleGrants = {
  ADMIN: allPermissionCodes,
  MANAGER: managerPermissionCodes,
  STAFF: [STAFF_WORKSPACE_PERMISSION],
};

async function seed() {
  const prisma = new PrismaService();
  try {
    await prisma.$transaction(async (tx) => {
      await tx.role.createMany({ data: SYSTEM_ROLE_CODES.map((code) => ({ code })), skipDuplicates: true });
      await tx.permission.createMany({
        data: allPermissionCodes.map((code) => ({ code })),
        skipDuplicates: true,
      });
      const roles = await tx.role.findMany({ where: { code: { in: Object.keys(roleGrants) } }, select: { id: true, code: true } });
      const permissions = await tx.permission.findMany({
        where: { code: { in: allPermissionCodes } }, select: { id: true, code: true },
      });
      await tx.rolePermission.createMany({
        data: roles.flatMap((role) => permissions
          .filter((permission) => roleGrants[role.code].includes(permission.code))
          .map(({ id }) => ({ roleId: role.id, permissionId: id }))),
        skipDuplicates: true,
      });
    });
    console.log('Default roles and administration permissions are ready.');
  } finally {
    await prisma.$disconnect();
  }
}

void seed().catch(() => {
  console.error('Security seed failed. Check the database connection and migration status.');
  process.exitCode = 1;
});
