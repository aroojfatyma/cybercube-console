import { parsePhoneNumberFromString } from 'libphonenumber-js'
import {
  createDefaultClientPermissionOverrides,
  type ClientPermissionOverrides,
} from '@/lib/client-rbac-matrix'
import {
  createDefaultPermissionOverrides,
  type InternalPermissionOverrides,
} from '@/lib/internal-rbac-matrix'

export type PermissionOverrides = Record<string, boolean>

/** Default country code for new user phone fields (Saudi Arabia). */
export const DEFAULT_PHONE_COUNTRY_CODE = '+966'

export type WizardUserDraft = {
  id: string
  fullName: string
  email: string
  phoneCountryCode: string
  phoneNumber: string
  position: string
  role: string
  permissionOverrides: PermissionOverrides
}

export function createWizardUserDraft(
  defaultRole: string,
  audience: 'internal' | 'client' = 'internal',
): WizardUserDraft {
  const permissionOverrides: PermissionOverrides =
    audience === 'client'
      ? createDefaultClientPermissionOverrides(defaultRole)
      : createDefaultPermissionOverrides(defaultRole)

  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `row-${Date.now()}-${Math.random()}`,
    fullName: '',
    email: '',
    phoneCountryCode: DEFAULT_PHONE_COUNTRY_CODE,
    phoneNumber: '',
    position: '',
    role: defaultRole,
    permissionOverrides,
  }
}

export function defaultPermissionOverridesForRole(
  displayRole: string,
  audience: 'internal' | 'client',
): InternalPermissionOverrides | ClientPermissionOverrides {
  return audience === 'client'
    ? createDefaultClientPermissionOverrides(displayRole)
    : createDefaultPermissionOverrides(displayRole)
}

export function parseFullName(fullName: string): { firstname: string; lastname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return { firstname: parts[0], lastname: parts.slice(1).join(' ') }
  }
  const single = parts[0] ?? ''
  return { firstname: single, lastname: '' }
}

/** PATCH payload name fields — omit empty lastname so backend partial update does not validate it. */
export function buildNamePatchFields(fullName: string): { firstname: string; lastname?: string } {
  const { firstname, lastname } = parseFullName(fullName)
  const last = lastname.trim()
  return last ? { firstname, lastname: last } : { firstname }
}

/** Prefill phone country + national number from API user fields. */
export function phoneFieldsFromUser(user: {
  phone?: string | null
  phoneCountryCode?: string | null
  phoneNumber?: string | null
}): { phoneCountryCode: string; phoneNumber: string } {
  const code = user.phoneCountryCode?.trim()
  const national = user.phoneNumber?.trim()
  if (code) {
    return {
      phoneCountryCode: code.startsWith('+') ? code : `+${code}`,
      phoneNumber: national ?? '',
    }
  }
  const full = user.phone?.trim()
  if (full) {
    const parsed = parsePhoneNumberFromString(full)
    if (parsed) {
      return {
        phoneCountryCode: `+${parsed.countryCallingCode}`,
        phoneNumber: parsed.nationalNumber,
      }
    }
  }
  return { phoneCountryCode: DEFAULT_PHONE_COUNTRY_CODE, phoneNumber: '' }
}

/** PATCH payload fields for optional phone (clears when national number empty). */
export function buildPhoneUpdateFields(
  phoneCountryCode: string,
  phoneNumber: string,
): { phoneCountryCode: string | null; phoneNumber: string | null } {
  const national = phoneNumber.trim()
  if (!national) {
    return { phoneCountryCode: null, phoneNumber: null }
  }
  const code = phoneCountryCode.trim() || DEFAULT_PHONE_COUNTRY_CODE
  return {
    phoneCountryCode: code,
    phoneNumber: national,
  }
}

export function formatPhoneDisplay(phoneCountryCode: string, phoneNumber: string, phone?: string | null): string {
  if (phoneCountryCode && phoneNumber) {
    return `${phoneCountryCode} ${phoneNumber}`.trim()
  }
  return phone?.trim() || '—'
}

/** Map API status to display label for tables and profile. */
export function formatUserStatusDisplay(
  status?: string | null,
  inviteAccepted?: boolean,
): string {
  const raw = (status ?? '').toLowerCase().trim()

  if (raw === 'suspended') return 'Suspended'
  if (raw === 'deactivated' || raw === 'disabled') return 'Deactivated'
  if (raw === 'active') return 'Active'
  if (inviteAccepted === true) return 'Active'
  if (raw === 'invited' || inviteAccepted === false) return 'Invited'
  if (!raw) {
    if (inviteAccepted === undefined) return 'Pending'
    return inviteAccepted ? 'Active' : 'Invited'
  }

  const label = status ?? ''
  if (!label) return 'Pending'
  return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase()
}

export function matchesStatusFilter(
  displayStatus: string | undefined,
  filter: string,
  statusRaw?: string | null,
  inviteAccepted?: boolean,
): boolean {
  if (filter === 'All') return true
  const display =
    displayStatus?.trim() ||
    formatUserStatusDisplay(statusRaw, inviteAccepted)
  const filterLower = filter.toLowerCase()
  if (filterLower === 'pending') {
    const d = display.toLowerCase()
    return d === 'pending' || d === 'invited'
  }
  if (filterLower === 'invited') {
    const d = display.toLowerCase()
    return d === 'invited' || d === 'pending'
  }
  return display.toLowerCase() === filterLower
}

export function isUserStatusInvited(displayStatus: string): boolean {
  const d = displayStatus.toLowerCase()
  return d === 'invited' || d === 'pending'
}

export const CLIENT_ROLE_MAP: Record<string, string> = {
  'View-Only': 'client_view_only',
  Custom: 'client_custom',
  Admin: 'client_admin',
}

export const INTERNAL_ROLE_MAP: Record<string, string> = {
  Trainee: 'internal_trainee',
  'Security Analyst': 'internal_security_analyst',
  'Super Admin': 'internal_super_admin',
}

export const INTERNAL_ASSIGNABLE_ROLES = ['Trainee', 'Security Analyst', 'Super Admin'] as const

export type InternalAssignableRole = (typeof INTERNAL_ASSIGNABLE_ROLES)[number]

export function isInternalSuperAdminUser(user: {
  role?: string | null
  roleInternal?: string | null
}): boolean {
  const raw = String(user.roleInternal ?? user.role ?? '').trim()
  if (!raw) return false
  if (raw.toLowerCase() === 'internal_super_admin') return true
  return getRoleDisplayLabel(raw) === 'Super Admin'
}

export function filterInternalAssignableRoles(
  canManageSuperAdminAccounts: boolean,
): readonly InternalAssignableRole[] {
  if (canManageSuperAdminAccounts) return INTERNAL_ASSIGNABLE_ROLES
  return INTERNAL_ASSIGNABLE_ROLES.filter((role) => role !== 'Super Admin')
}

export function isUserStatusActive(displayStatus: string): boolean {
  return displayStatus.toLowerCase() === 'active'
}

const INTERNAL_ROLE_TO_DISPLAY: Record<string, string> = {
  internal_trainee: 'Trainee',
  internal_security_analyst: 'Security Analyst',
  internal_super_admin: 'Super Admin',
}

const CLIENT_ROLE_TO_DISPLAY: Record<string, string> = {
  client_view_only: 'View-Only',
  client_custom: 'Custom',
  client_admin: 'Admin',
}

/** Normalize API or display role to a filter-friendly display label. */
export function getRoleDisplayLabel(role?: string | null): string {
  const raw = String(role ?? '').trim()
  if (!raw) return ''
  const lower = raw.toLowerCase()
  if (INTERNAL_ROLE_TO_DISPLAY[lower]) return INTERNAL_ROLE_TO_DISPLAY[lower]
  if (CLIENT_ROLE_TO_DISPLAY[lower]) return CLIENT_ROLE_TO_DISPLAY[lower]
  for (const [display, api] of Object.entries(INTERNAL_ROLE_MAP)) {
    if (lower === api.toLowerCase()) return display
  }
  for (const [display, api] of Object.entries(CLIENT_ROLE_MAP)) {
    if (lower === api.toLowerCase()) return display
  }
  return raw
}

export function isUserStatusDeactivated(displayStatus: string): boolean {
  const d = displayStatus.toLowerCase()
  return d === 'deactivated' || d === 'disabled' || d === 'inactive' || d === 'suspended'
}

/** Row action visibility for the users table ⋮ menu. */
export function getUserRowMenuState(user: {
  status?: string
  inviteAccepted?: boolean
}): { showResendInvite: boolean } {
  const display =
    user.status?.trim() ||
    formatUserStatusDisplay(undefined, user.inviteAccepted)
  const invited = isUserStatusInvited(display)
  const deactivated = isUserStatusDeactivated(display)
  return {
    showResendInvite: invited && !deactivated,
  }
}
