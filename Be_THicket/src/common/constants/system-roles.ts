export const ADMIN_ROLE_CODE = 'ADMIN';
export const STAFF_ROLE_CODE = 'STAFF';
export const OPERATIONS_MANAGER_ROLES = [ADMIN_ROLE_CODE, 'MANAGER'];
export const STAFF_DIRECTORY_ROLES = [STAFF_ROLE_CODE, ...OPERATIONS_MANAGER_ROLES];
export const SYSTEM_ROLE_CODES = [ADMIN_ROLE_CODE, 'MANAGER', STAFF_ROLE_CODE, 'CUSTOMER'] as const;

export function isSystemRole(code: string): boolean {
  return SYSTEM_ROLE_CODES.some((systemCode) => systemCode === code.toUpperCase());
}
