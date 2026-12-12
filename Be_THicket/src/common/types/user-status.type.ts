export const MANAGED_USER_STATUSES = ['ACTIVE', 'LOCKED', 'DISABLED'] as const;
export const USER_STATUSES = [...MANAGED_USER_STATUSES, 'PENDING_VERIFICATION'] as const;

export type ManagedUserStatus = (typeof MANAGED_USER_STATUSES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
