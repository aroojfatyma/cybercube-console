/**
 * Internal user RBAC matrix (product spec).
 *
 * Role mapping (display label → spec name):
 * - Super Admin → Super Admin
 * - Security Analyst → Admin Analyst
 * - Trainee → Analyst
 */

export type InternalRbacRoleKey = 'super_admin' | 'admin_analyst' | 'analyst'

export type RoleDefault = 'yes' | 'no' | 'optional'

export type InternalPermissionOverrides = Record<string, boolean>

export type InternalPermissionDefinition = {
  key: string
  label: string
  description?: string
  category: string
  superAdmin: RoleDefault
  adminAnalyst: RoleDefault
  analyst: RoleDefault
}

export const INTERNAL_RBAC_CATEGORIES = [
  'Platform & Client Access',
  'Incident & Threat Management',
  'Client-Side Operations',
  'Internal User Management',
  'Administration & Visibility',
  'Billing & System Controls',
] as const

export type InternalRbacCategory = (typeof INTERNAL_RBAC_CATEGORIES)[number]

/** Display labels used in the users UI (maps to API role slugs via INTERNAL_ROLE_MAP). */
export const INTERNAL_RBAC_DISPLAY_ROLES = ['Super Admin', 'Security Analyst', 'Trainee'] as const

export type InternalRbacDisplayRole = (typeof INTERNAL_RBAC_DISPLAY_ROLES)[number]

export const DISPLAY_ROLE_TO_RBAC_KEY: Record<string, InternalRbacRoleKey> = {
  'Super Admin': 'super_admin',
  'Security Analyst': 'admin_analyst',
  Trainee: 'analyst',
}

export const RBAC_KEY_TO_DISPLAY_ROLE: Record<InternalRbacRoleKey, InternalRbacDisplayRole> = {
  super_admin: 'Super Admin',
  admin_analyst: 'Security Analyst',
  analyst: 'Trainee',
}

export const INTERNAL_RBAC_PERMISSIONS: InternalPermissionDefinition[] = [
  // Platform & Client Access
  {
    key: 'access_all_client_organizations',
    label: 'Access all client organizations',
    category: 'Platform & Client Access',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'optional',
  },
  {
    key: 'access_all_products',
    label: 'Access all products',
    category: 'Platform & Client Access',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'optional',
  },
  {
    key: 'create_organization',
    label: 'Create organization',
    category: 'Platform & Client Access',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'manage_client_organizations',
    label: 'Manage / edit client organizations',
    category: 'Platform & Client Access',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'delete_organization',
    label: 'Delete organization',
    category: 'Platform & Client Access',
    superAdmin: 'yes',
    adminAnalyst: 'no',
    analyst: 'no',
  },
  // Incident & Threat Management
  {
    key: 'view_incidents_findings',
    label: 'View incidents, findings, and related data',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'yes',
  },
  {
    key: 'create_edit_incidents',
    label: 'Create or edit incidents',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'change_incident_status',
    label: 'Change incident status',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'change_incident_severity',
    label: 'Change incident severity',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'manage_incident_tags',
    label: 'Manage incident tags',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'delete_incidents',
    label: 'Delete incidents',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'no',
  },
  {
    key: 'approve_reject_submitted_threats',
    label: 'Approve or reject submitted threats',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'comment_on_incidents',
    label: 'Comment on incidents and post updates',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'approve_reject_workspace_findings',
    label: 'Approve or reject workspace findings',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'add_findings_manually',
    label: 'Add findings manually',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'request_on_demand_analysis',
    label: 'Request on-demand analysis',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'respond_on_demand_analysis',
    label: 'Respond to on-demand analysis requests',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'process_takedown_requests',
    label: 'Process takedown requests',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'modify_pre_auth',
    label: 'Modify pre-auth',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'add_approve_identifiers',
    label: 'Add & approve identifiers',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'optional',
  },
  {
    key: 'change_leak_status',
    label: 'Change leak status',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'yes',
    analyst: 'no',
  },
  {
    key: 'manage_easm_initial_scan',
    label: 'Manage EASM initial scan in the organization section',
    category: 'Incident & Threat Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  // Client-Side Operations
  {
    key: 'approve_client_assets_domains',
    label: 'Approve client assets and domains',
    category: 'Client-Side Operations',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'approve_tprm_vendor_requests',
    label: 'Approve TPRM vendor requests',
    category: 'Client-Side Operations',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'view_all_users',
    label: 'View all users',
    category: 'Client-Side Operations',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'manage_client_users',
    label: 'Manage client users',
    category: 'Client-Side Operations',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  // Internal User Management
  {
    key: 'invite_users',
    label: 'Invite users',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'disable_deactivate_users',
    label: 'Disable, deactivate, and re-enable users',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'delete_users',
    label: 'Delete users',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'no',
    analyst: 'no',
  },
  {
    key: 'assign_modify_roles',
    label: 'Assign or modify roles',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'manage_super_admin_accounts',
    label: 'Create / manage Super Admin accounts',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'no',
    analyst: 'no',
  },
  {
    key: 'configure_product_module_access',
    label: 'Configure product / module access for users',
    category: 'Internal User Management',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  // Administration & Visibility
  {
    key: 'view_audit_logs',
    label: 'View audit logs',
    category: 'Administration & Visibility',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'manage_tags_inventory',
    label: 'Manage tags inventory',
    category: 'Administration & Visibility',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'configure_integrations',
    label: 'Configure integrations',
    category: 'Administration & Visibility',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  // Billing & System Controls
  {
    key: 'view_subscriptions',
    label: 'View subscriptions',
    category: 'Billing & System Controls',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'modify_subscriptions',
    label: 'Modify subscriptions',
    category: 'Billing & System Controls',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
  {
    key: 'delete_subscriptions',
    label: 'Delete subscriptions',
    category: 'Billing & System Controls',
    superAdmin: 'yes',
    adminAnalyst: 'no',
    analyst: 'no',
  },
  {
    key: 'create_subscriptions',
    label: 'Create subscriptions',
    category: 'Billing & System Controls',
    superAdmin: 'yes',
    adminAnalyst: 'optional',
    analyst: 'no',
  },
]

const permissionByKey = new Map(INTERNAL_RBAC_PERMISSIONS.map((p) => [p.key, p]))

export function displayRoleToRbacKey(displayRole: string): InternalRbacRoleKey {
  return DISPLAY_ROLE_TO_RBAC_KEY[displayRole] ?? 'admin_analyst'
}

function roleColumn(roleKey: InternalRbacRoleKey): keyof Pick<
  InternalPermissionDefinition,
  'superAdmin' | 'adminAnalyst' | 'analyst'
> {
  if (roleKey === 'super_admin') return 'superAdmin'
  if (roleKey === 'analyst') return 'analyst'
  return 'adminAnalyst'
}

export function getPermissionDefault(
  permissionKey: string,
  roleKey: InternalRbacRoleKey,
): RoleDefault | undefined {
  const def = permissionByKey.get(permissionKey)
  if (!def) return undefined
  return def[roleColumn(roleKey)]
}

export function apiRoleToInternalRbacKey(
  roleInternal: string | null | undefined,
): InternalRbacRoleKey | null {
  if (!roleInternal) return null
  const normalized = roleInternal.toLowerCase()
  if (normalized === 'internal_super_admin') return 'super_admin'
  if (normalized === 'internal_trainee') return 'analyst'
  if (normalized === 'internal_security_analyst') return 'admin_analyst'
  return null
}

export function isInternalTraineeRole(roleInternal: string | null | undefined): boolean {
  return String(roleInternal ?? '').toLowerCase() === 'internal_trainee'
}

/** When roleInternal is missing, infer from stored overrides (legacy users only). */
export function inferInternalRoleFromOverrides(
  overrides: InternalPermissionOverrides | null | undefined,
): InternalRbacRoleKey | null {
  if (!overrides || typeof overrides !== 'object') return null
  const keys = Object.keys(overrides)
  if (keys.length === 0) return null

  for (const perm of INTERNAL_RBAC_PERMISSIONS) {
    if (!Object.prototype.hasOwnProperty.call(overrides, perm.key)) continue
    if (perm.analyst === 'no' && perm.adminAnalyst === 'optional') {
      return 'admin_analyst'
    }
  }

  const hasAdminAnalystOnlyOptional = keys.some((key) => {
    const perm = permissionByKey.get(key)
    return perm && perm.analyst === 'no' && perm.adminAnalyst === 'optional'
  })
  if (!hasAdminAnalystOnlyOptional) {
    const hasTraineeOptionalGrant = keys.some((key) => {
      const perm = permissionByKey.get(key)
      return (
        perm &&
        perm.analyst === 'optional' &&
        perm.adminAnalyst === 'yes' &&
        overrides[key] === true
      )
    })
    if (hasTraineeOptionalGrant) return 'analyst'
  }

  return 'admin_analyst'
}

function resolveConfigurablePermissionGrant(
  permissionKey: string,
  defaultForRole: RoleDefault,
  overrides: InternalPermissionOverrides | null | undefined,
): boolean {
  if (defaultForRole === 'no') return false
  if (defaultForRole === 'yes' || defaultForRole === 'optional') {
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, permissionKey)) {
      return Boolean(overrides[permissionKey])
    }
    return defaultForRole === 'yes'
  }
  return false
}

export function resolveEffectiveInternalRoleKey(
  roleInternal: string | null | undefined,
  overrides: InternalPermissionOverrides | null | undefined,
): InternalRbacRoleKey | null {
  return apiRoleToInternalRbacKey(roleInternal) ?? inferInternalRoleFromOverrides(overrides)
}

export function isInternalPermissionGranted(
  roleInternal: string | null | undefined,
  permissionKey: string,
  overrides: InternalPermissionOverrides | null | undefined,
): boolean {
  if (
    permissionKey === 'change_leak_status' &&
    (isInternalTraineeRole(roleInternal) ||
      resolveEffectiveInternalRoleKey(roleInternal, overrides) === 'analyst')
  ) {
    return false
  }

  const roleKey = resolveEffectiveInternalRoleKey(roleInternal, overrides)
  if (!roleKey) return false

  const defaultForRole = getPermissionDefault(permissionKey, roleKey)
  if (!defaultForRole) return false
  return resolveConfigurablePermissionGrant(permissionKey, defaultForRole, overrides)
}

export function resolveInternalGrantedPermissionKeys(
  roleInternal: string | null | undefined,
  overrides: InternalPermissionOverrides | null | undefined,
): string[] {
  const roleKey = resolveEffectiveInternalRoleKey(roleInternal, overrides)
  if (!roleKey) return []
  return INTERNAL_RBAC_PERMISSIONS.filter((p) =>
    isInternalPermissionGranted(roleInternal, p.key, overrides),
  ).map((p) => p.key)
}

export function getPermissionsByCategory(category: InternalRbacCategory): InternalPermissionDefinition[] {
  return INTERNAL_RBAC_PERMISSIONS.filter((p) => p.category === category)
}

/** Role template defaults for every permission the admin can configure (yes + optional). */
export function createDefaultPermissionOverrides(displayRole: string): InternalPermissionOverrides {
  const roleKey = displayRoleToRbacKey(displayRole)
  const overrides: InternalPermissionOverrides = {}
  for (const perm of INTERNAL_RBAC_PERMISSIONS) {
    const defaultForRole = perm[roleColumn(roleKey)]
    if (defaultForRole === 'yes') {
      overrides[perm.key] = true
    } else if (defaultForRole === 'optional') {
      overrides[perm.key] = false
    }
  }
  return overrides
}

/** Keep configurable keys for the role; coerce to boolean with role-template fallbacks. */
export function sanitizePermissionOverrides(
  displayRole: string,
  overrides: InternalPermissionOverrides | null | undefined,
): InternalPermissionOverrides {
  const roleKey = displayRoleToRbacKey(displayRole)
  const sanitized: InternalPermissionOverrides = {}
  if (!overrides || typeof overrides !== 'object') {
    return createDefaultPermissionOverrides(displayRole)
  }
  for (const perm of INTERNAL_RBAC_PERMISSIONS) {
    const defaultForRole = perm[roleColumn(roleKey)]
    if (defaultForRole !== 'yes' && defaultForRole !== 'optional') continue
    sanitized[perm.key] = Object.prototype.hasOwnProperty.call(overrides, perm.key)
      ? Boolean(overrides[perm.key])
      : defaultForRole === 'yes'
  }
  return sanitized
}

export function isPermissionGranted(
  permissionKey: string,
  displayRole: string,
  overrides: InternalPermissionOverrides,
): boolean {
  const roleKey = displayRoleToRbacKey(displayRole)
  const def = permissionByKey.get(permissionKey)
  if (!def) return false
  const defaultForRole = def[roleColumn(roleKey)]
  if (!defaultForRole) return false
  return resolveConfigurablePermissionGrant(permissionKey, defaultForRole, overrides)
}

export function resolveGrantedPermissionKeys(
  displayRole: string,
  overrides: InternalPermissionOverrides,
): string[] {
  return INTERNAL_RBAC_PERMISSIONS.filter((p) => isPermissionGranted(p.key, displayRole, overrides)).map(
    (p) => p.key,
  )
}

export type InternalPermissionStats = {
  configurableTotal: number
  grantedCount: number
  customizedCount: number
  lockedDenied: number
}

export function summarizePermissionStats(
  displayRole: string,
  overrides: InternalPermissionOverrides,
): InternalPermissionStats {
  const roleKey = displayRoleToRbacKey(displayRole)
  let configurableTotal = 0
  let grantedCount = 0
  let customizedCount = 0
  let lockedDenied = 0

  for (const perm of INTERNAL_RBAC_PERMISSIONS) {
    const defaultForRole = perm[roleColumn(roleKey)]
    if (defaultForRole === 'yes' || defaultForRole === 'optional') {
      configurableTotal += 1
      const granted = isPermissionGranted(perm.key, displayRole, overrides)
      const roleDefaultGranted = defaultForRole === 'yes'
      if (granted) grantedCount += 1
      if (granted !== roleDefaultGranted) customizedCount += 1
    } else if (defaultForRole === 'no') {
      lockedDenied += 1
    }
  }

  return { configurableTotal, grantedCount, customizedCount, lockedDenied }
}

export function listConfigurablePermissionKeys(displayRole: string): string[] {
  const roleKey = displayRoleToRbacKey(displayRole)
  return INTERNAL_RBAC_PERMISSIONS.filter((p) => {
    const defaultForRole = p[roleColumn(roleKey)]
    return defaultForRole === 'yes' || defaultForRole === 'optional'
  }).map((p) => p.key)
}

/** @deprecated Use listConfigurablePermissionKeys */
export function listOptionalPermissionKeys(displayRole: string): string[] {
  return listConfigurablePermissionKeys(displayRole)
}

/** Permissions step helper copy based on assigned role(s). */
export function getPermissionsStepDescription(displayRoles: string[]): string {
  const roleKeys = [...new Set(displayRoles.map((role) => displayRoleToRbacKey(role)))]
  const allSuperAdmin = roleKeys.length > 0 && roleKeys.every((key) => key === 'super_admin')
  const hasSuperAdmin = roleKeys.includes('super_admin')

  if (allSuperAdmin) {
    return 'Super Admins have full platform access. You can continue to review — no permissions need to be configured.'
  }
  if (hasSuperAdmin) {
    return 'Grant optional permissions where needed. Users assigned Super Admin already have full access.'
  }
  return 'Configure capabilities for this user. Defaults match the selected role; enable or disable individual permissions as needed.'
}
