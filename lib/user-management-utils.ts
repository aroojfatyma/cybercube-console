import { parsePhoneNumberFromString } from 'libphonenumber-js'

export type WizardUserDraft = {
  id: string
  fullName: string
  email: string
  phoneCountryCode: string
  phoneNumber: string
  position: string
  role: string
}

export function createWizardUserDraft(defaultRole: string): WizardUserDraft {
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `row-${Date.now()}-${Math.random()}`,
    fullName: '',
    email: '',
    phoneCountryCode: '+1',
    phoneNumber: '',
    position: '',
    role: defaultRole,
  }
}

export function parseFullName(fullName: string): { firstname: string; lastname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return { firstname: parts[0], lastname: parts.slice(1).join(' ') }
  }
  const single = parts[0] ?? ''
  return { firstname: single, lastname: '' }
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
  return { phoneCountryCode: '+1', phoneNumber: '' }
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
  const code = phoneCountryCode.trim() || '+1'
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

export function isUserStatusActive(displayStatus: string): boolean {
  return displayStatus.toLowerCase() === 'active'
}

export function isUserStatusDeactivated(displayStatus: string): boolean {
  const d = displayStatus.toLowerCase()
  return d === 'deactivated' || d === 'disabled' || d === 'inactive'
}

/** Row action visibility for the users table ⋮ menu. */
export function getUserRowMenuState(user: {
  status?: string
  inviteAccepted?: boolean
}): { showResendInvite: boolean; showDisable: boolean } {
  const display =
    user.status?.trim() ||
    formatUserStatusDisplay(undefined, user.inviteAccepted)
  const invited = isUserStatusInvited(display)
  const deactivated = isUserStatusDeactivated(display)
  return {
    showResendInvite: invited && !deactivated,
    showDisable: !invited,
  }
}
