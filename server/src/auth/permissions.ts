import type { adminRoleEnum } from '../db/schema/enums.js';

export type AdminRole = (typeof adminRoleEnum.enumValues)[number];

/**
 * The single role matrix. Every guard and (later) permission check reads this
 * map; no route should compare role strings itself. The tiers are cumulative
 * by construction (manager spreads staff, super_admin spreads manager).
 */
export const PERMISSIONS = [
  // Operational work every operator can do.
  'orders:read',
  'orders:update_status',
  'orders:update_notes',
  'customers:read',
  'inventory:read',
  'inventory:update_stock',
  'dashboard:read',
  // Catalog and money-adjacent work: manager and above.
  'orders:cancel',
  'orders:refund',
  'orders:bulk_actions',
  'catalog:read',
  'catalog:manage',
  'categories:manage',
  'coupons:manage',
  'reports:read',
  // Store-wide configuration and operator management: super_admin only.
  'settings:manage',
  'admins:manage',
  'audit:read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const STAFF_PERMISSIONS: readonly Permission[] = [
  'orders:read',
  'orders:update_status',
  'orders:update_notes',
  'customers:read',
  'inventory:read',
  'inventory:update_stock',
  'dashboard:read',
];

const MANAGER_PERMISSIONS: readonly Permission[] = [
  ...STAFF_PERMISSIONS,
  'orders:cancel',
  'orders:refund',
  'orders:bulk_actions',
  'catalog:read',
  'catalog:manage',
  'categories:manage',
  'coupons:manage',
  'reports:read',
];

const SUPER_ADMIN_PERMISSIONS: readonly Permission[] = [
  ...MANAGER_PERMISSIONS,
  'settings:manage',
  'admins:manage',
  'audit:read',
];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  staff: STAFF_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  super_admin: SUPER_ADMIN_PERMISSIONS,
};

/** Roles in ascending authority; super_admin satisfies every role check. */
export const ROLES_BY_AUTHORITY: readonly AdminRole[] = ['staff', 'manager', 'super_admin'];

export function permissionsFor(role: AdminRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function can(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
