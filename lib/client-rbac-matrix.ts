/**
 * Client user RBAC matrix (product spec).
 * Roles: Admin, Custom, View-Only (maps to client_admin, client_custom, client_view_only).
 */

export type ClientRbacRoleKey = 'admin' | 'custom' | 'view_only'

export type RoleDefault = 'yes' | 'no' | 'optional'

export type ClientPermissionOverrides = Record<string, boolean>

export type ClientPermissionDefinition = {
  key: string
  label: string
  category: string
  admin: RoleDefault
  custom: RoleDefault
  viewOnly: RoleDefault
}

export const CLIENT_RBAC_CATEGORIES = [
  'Platform Access',
  'Incident & Threat Management',
  'User Management',
  'Administration',
] as const

export type ClientRbacCategory = (typeof CLIENT_RBAC_CATEGORIES)[number]

export const DISPLAY_ROLE_TO_CLIENT_RBAC_KEY: Record<string, ClientRbacRoleKey> = {
  Admin: 'admin',
  Custom: 'custom',
  'View-Only': 'view_only',
}

const permissionByKey = new Map<string, ClientPermissionDefinition>()

export const CLIENT_RBAC_PERMISSIONS: ClientPermissionDefinition[] = [
  {
    key: 'access_all_products_subscription',
    label: 'Access all products under subscription',
    category: 'Platform Access',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'optional',
  },
  {
    key: 'access_specific_modules',
    label: 'Access specific modules within a product',
    category: 'Platform Access',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'optional',
  },
  {
    key: 'request_takedowns',
    label: 'Request takedowns on incidents',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'comment_on_incidents',
    label: 'Comment on incidents and post updates',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'adjust_pre_auth_rules',
    label: 'Adjust pre-authorization rules',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'submit_threats_manually',
    label: 'Submit threats manually',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'request_add_keywords_identifiers',
    label: 'Request to add keywords in identifiers',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'change_leak_statuses',
    label: 'Change statuses in leaks',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'request_on_demand_analysis',
    label: 'Request on-demand analysis',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'add_manage_assets_domains',
    label: 'Add and manage assets and domains',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'request_rescan',
    label: 'Request rescan',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'request_add_vendors_tprm',
    label: 'Request to add vendors (TPRM)',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'generate_scheduled_reports',
    label: 'Generate & scheduled reports',
    category: 'Incident & Threat Management',
    admin: 'yes',
    custom: 'yes',
    viewOnly: 'yes',
  },
  {
    key: 'invite_users',
    label: 'Invite new users to the platform',
    category: 'User Management',
    admin: 'yes',
    custom: 'no',
    viewOnly: 'no',
  },
  {
    key: 'disable_deactivate_users',
    label: 'Disable, deactivate, and re-enable users',
    category: 'User Management',
    admin: 'yes',
    custom: 'no',
    viewOnly: 'no',
  },
  {
    key: 'assign_modify_roles',
    label: 'Assign and modify roles for all users',
    category: 'User Management',
    admin: 'yes',
    custom: 'no',
    viewOnly: 'no',
  },
  {
    key: 'configure_custom_view_only_access',
    label: 'Configure access for Custom and View Only users',
    category: 'User Management',
    admin: 'yes',
    custom: 'no',
    viewOnly: 'no',
  },
  {
    key: 'manage_integrations_keys',
    label: 'Manage integrations and create keys (CubeIntel & CubeX)',
    category: 'Administration',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'view_subscription_usage_credits',
    label: 'View subscription usage / credits',
    category: 'Administration',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'view_users_entities_subscription',
    label: 'View all users and entities in subscription',
    category: 'Administration',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'view_full_audit_log',
    label: 'View full audit log',
    category: 'Administration',
    admin: 'yes',
    custom: 'optional',
    viewOnly: 'no',
  },
  {
    key: 'turn_on_notifications',
    label: 'Turn on notifications',
    category: 'Administration',
    admin: 'yes',
    custom: 'yes',
    viewOnly: 'yes',
  },
]

CLIENT_RBAC_PERMISSIONS.forEach((p) => permissionByKey.set(p.key, p))

export function displayRoleToClientRbacKey(displayRole: string): ClientRbacRoleKey {
  return DISPLAY_ROLE_TO_CLIENT_RBAC_KEY[displayRole] ?? 'view_only'
}

export function apiRoleToClientRbacKey(roleClient: string | null | undefined): ClientRbacRoleKey | null {
  if (!roleClient) return null
  const normalized = roleClient.toLowerCase()
  if (normalized === 'client_admin') return 'admin'
  if (normalized === 'client_custom') return 'custom'
  if (normalized === 'client_view_only') return 'view_only'
  return null
}

/** When subscription binding has no roleClient, infer from stored overrides. */
export function inferClientRoleFromOverrides(
  overrides: ClientPermissionOverrides | null | undefined,
): ClientRbacRoleKey | null {
  if (!overrides || typeof overrides !== 'object') return null
  for (const perm of CLIENT_RBAC_PERMISSIONS) {
    if (!Object.prototype.hasOwnProperty.call(overrides, perm.key)) continue
    if (perm.viewOnly === 'no' && perm.custom === 'optional') {
      return 'custom'
    }
  }
  if (Object.keys(overrides).length > 0) return 'view_only'
  return null
}

export function resolveEffectiveClientRoleKey(
  roleClient: string | null | undefined,
  overrides: ClientPermissionOverrides | null | undefined,
): ClientRbacRoleKey | null {
  return apiRoleToClientRbacKey(roleClient) ?? inferClientRoleFromOverrides(overrides)
}

export function isClientPermissionGranted(
  roleClient: string | null | undefined,
  permissionKey: string,
  overrides: ClientPermissionOverrides | null | undefined,
): boolean {
  const roleKey = resolveEffectiveClientRoleKey(roleClient, overrides)
  if (!roleKey) return false

  const defaultForRole = getClientPermissionDefault(permissionKey, roleKey)
  if (!defaultForRole) return false
  if (defaultForRole === 'yes') return true
  if (defaultForRole === 'no') return false
  return Boolean(overrides?.[permissionKey])
}

export function resolveClientGrantedPermissionKeys(
  roleClient: string | null | undefined,
  overrides: ClientPermissionOverrides | null | undefined,
): string[] {
  const roleKey = resolveEffectiveClientRoleKey(roleClient, overrides)
  if (!roleKey) return []
  return CLIENT_RBAC_PERMISSIONS.filter((p) =>
    isClientPermissionGranted(roleClient, p.key, overrides),
  ).map((p) => p.key)
}

function roleColumn(roleKey: ClientRbacRoleKey): keyof Pick<ClientPermissionDefinition, 'admin' | 'custom' | 'viewOnly'> {
  if (roleKey === 'admin') return 'admin'
  if (roleKey === 'custom') return 'custom'
  return 'viewOnly'
}

export function getClientPermissionDefault(
  permissionKey: string,
  roleKey: ClientRbacRoleKey,
): RoleDefault | undefined {
  const def = permissionByKey.get(permissionKey)
  if (!def) return undefined
  return def[roleColumn(roleKey)]
}

export function getClientPermissionsByCategory(category: ClientRbacCategory): ClientPermissionDefinition[] {
  return CLIENT_RBAC_PERMISSIONS.filter((p) => p.category === category)
}

export function createDefaultClientPermissionOverrides(displayRole: string): ClientPermissionOverrides {
  const roleKey = displayRoleToClientRbacKey(displayRole)
  const overrides: ClientPermissionOverrides = {}
  for (const perm of CLIENT_RBAC_PERMISSIONS) {
    if (perm[roleColumn(roleKey)] === 'optional') {
      // Keep product access on by default for Custom / View-Only so demoting Admin
      // (or inviting View-Only) does not lock the home page until toggles are set.
      overrides[perm.key] = perm.key === 'access_all_products_subscription'
    }
  }
  return overrides
}

export function sanitizeClientPermissionOverrides(
  displayRole: string,
  overrides: ClientPermissionOverrides | null | undefined,
): ClientPermissionOverrides {
  const roleKey = displayRoleToClientRbacKey(displayRole)
  const sanitized: ClientPermissionOverrides = {}
  if (!overrides || typeof overrides !== 'object') {
    return createDefaultClientPermissionOverrides(displayRole)
  }
  for (const perm of CLIENT_RBAC_PERMISSIONS) {
    if (perm[roleColumn(roleKey)] !== 'optional') continue
    sanitized[perm.key] = Boolean(overrides[perm.key])
  }
  return sanitized
}

export function summarizeClientPermissionStats(
  displayRole: string,
  overrides: ClientPermissionOverrides,
): { optionalTotal: number; optionalGranted: number } {
  const roleKey = displayRoleToClientRbacKey(displayRole)
  let optionalTotal = 0
  let optionalGranted = 0
  for (const perm of CLIENT_RBAC_PERMISSIONS) {
    if (perm[roleColumn(roleKey)] !== 'optional') continue
    optionalTotal += 1
    if (overrides[perm.key]) optionalGranted += 1
  }
  return { optionalTotal, optionalGranted }
}

export function listOptionalClientPermissionKeys(displayRole: string): string[] {
  const roleKey = displayRoleToClientRbacKey(displayRole)
  return CLIENT_RBAC_PERMISSIONS.filter((p) => p[roleColumn(roleKey)] === 'optional').map((p) => p.key)
}

export function getClientPermissionsStepDescription(displayRoles: string[]): string {
  const roleKeys = [...new Set(displayRoles.map((role) => displayRoleToClientRbacKey(role)))]
  const allAdmin = roleKeys.length > 0 && roleKeys.every((key) => key === 'admin')
  const hasAdmin = roleKeys.includes('admin')

  if (allAdmin) {
    return 'Admins have full subscription access. You can continue to review — no extra permissions need to be configured.'
  }
  if (hasAdmin) {
    return 'Grant optional permissions where needed. Users assigned Admin already have full access.'
  }
  return 'Enable extra capabilities beyond what the selected role includes by default.'
}
