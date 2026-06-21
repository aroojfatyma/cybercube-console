import { CLIENT_RBAC_PERMISSIONS } from '@/lib/client-rbac-matrix'
import { INTERNAL_RBAC_PERMISSIONS } from '@/lib/internal-rbac-matrix'

const PRODUCT_LABELS: Record<string, string> = {
  DRP: 'CubeX',
  EASM: 'CubeSight',
  CUBEINTEL: 'CubeIntel',
  CUBEVISION: 'CubeVision',
}

const PERMISSION_KEY_BY_PHRASE = new Map<string, string>()
for (const permission of [...CLIENT_RBAC_PERMISSIONS, ...INTERNAL_RBAC_PERMISSIONS]) {
  PERMISSION_KEY_BY_PHRASE.set(permission.key.replace(/_/g, ' ').toLowerCase(), permission.key)
  PERMISSION_KEY_BY_PHRASE.set(permission.label.toLowerCase(), permission.key)
}

/** Lowercase + split camelCase/snake_case so `organizationId` and `organization id` both match. */
function normalizeMessageKey(message: string): string {
  return message
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const EXACT_BACKEND_MESSAGES: Record<string, string> = {
  forbidden: 'You do not have permission to perform this action.',
  'subscription not accessible': 'This subscription is not available to your account.',
  'you do not have access to this organization': 'You do not have access to this organization.',
  'you do not have access to this collection': 'You do not have access to this collection.',
  'no access to this organization': 'You do not have access to this organization.',
  'no access to these organizations': 'You do not have access to the selected organizations.',
  'only internal users can manage collections': 'Only internal users can manage collections.',
  'internal users add assets directly; use asset apis':
    'Internal users can add assets directly from the assets page.',
  'you must be signed in to request a takedown.': 'Please sign in to request a takedown.',
  'identifier already exists': 'This identifier already exists.',
  'invalid totp code': 'Invalid verification code. Please try again.',
  'invalid invite token': 'This invite link is invalid.',
  'this invite has already been used': 'This invite has already been used.',
  'this invite has already been accepted': 'This invite has already been accepted.',
  'this invite has expired': 'This invite has expired. Please request a new one.',
  'phone number is required to complete registration': 'Phone number is required to complete registration.',
  'username already exists': 'This username is already taken.',
  'email already exists': 'This email address is already in use.',
  'user with this email address not found': 'No account found for this email address.',
  'user associated with this invite not found': 'The user for this invite could not be found.',
  'invalid or expired otp': 'Invalid or expired verification code.',
  'invalid or expired email otp': 'Invalid or expired verification code.',
  'invalid or expired token': 'Your session has expired. Please sign in again.',
  'invalid refresh token': 'Your session has expired. Please sign in again.',
  'invalid webhook secret': 'Invalid webhook secret.',
  'invalid request or totp not enabled': 'Two-factor authentication is not set up for this account.',
  'totp is not enabled for this user. please set up totp first.':
    'Two-factor authentication is not set up. Please set up 2FA first.',
  'totp is not enabled for this user': 'Two-factor authentication is not set up for this account.',
  'totp is already enabled for this user': 'Two-factor authentication is already enabled.',
  'user not found or totp not set up': 'Two-factor authentication is not set up for this account.',
  'static totp code must be exactly 6 digits': 'Verification code must be exactly 6 digits.',
  'statictotpcode must be exactly 6 digits': 'Verification code must be exactly 6 digits.',
  'valid user id is required': 'Your session is invalid. Please sign in again.',
  'user id is required (from jwt or request body)': 'Your session is invalid. Please sign in again.',
  'organizationid is required': 'Please select an organization.',
  'organization id is required': 'Please select an organization.',
  'identifiervalue is required': 'Identifier value is required.',
  'identifier value is required': 'Identifier value is required.',
  'section is required': 'Section is required.',
  'name is required': 'Name is required.',
  'host is required': 'Host is required.',
  'startdate is required': 'Start date is required.',
  'at least one domain is required': 'At least one domain is required.',
  'at least one attachment is required for file or image requests':
    'Please attach at least one file or image.',
  'description is required for custom requests': 'Description is required.',
  'requestedby is required': 'Requester information is missing.',
  'requested by is required': 'Requester information is missing.',
  'no fields to update': 'No changes to save.',
  'invalid organization for billing.': 'The selected organization cannot be billed.',
  'unknown organization for billing.': 'The selected organization cannot be billed.',
  'invalid email format': 'Invalid email address.',
  'invalid regex pattern': 'Invalid search pattern.',
  'invalid webhook url': 'Invalid webhook URL.',
  'webhook url must use https': 'Webhook URL must use HTTPS.',
  'webhook url must include a hostname': 'Webhook URL must include a hostname.',
  'webhook url hostname is not allowed': 'Webhook URL hostname is not allowed.',
  'webhook url must not target private ip addresses': 'Webhook URL cannot target private IP addresses.',
  'webhook url is too long': 'Webhook URL is too long.',
  'authtoken is required for the selected authtype': 'An authentication token is required.',
  'subscription must be active or poc to invite users':
    'Users can only be invited on active or trial subscriptions.',
  'subscription must be active or poc to provision users':
    'Users can only be added on active or trial subscriptions.',
  'a pending invite already exists for this email': 'An invitation has already been sent to this email.',
  'user with this email already exists and has accepted their invite':
    'A user with this email already exists.',
  'organization with this domain already exists': 'An organization with this domain already exists.',
  'organization with this org id already exists': 'An organization with this ID already exists.',
  'organization with this org code already exists': 'An organization with this code already exists.',
  'user has already completed registration': 'This user has already completed registration.',
  'failed to send invite email': 'Could not send the invitation email. Please try again.',
  'subscription is already closed': 'This subscription is already closed.',
  'can only activate subscriptions in draft status': 'Only draft subscriptions can be activated.',
  'can only set policy for subscriptions in draft status': 'Policy can only be set for draft subscriptions.',
  'subscription must have at least one organization attached':
    'Attach at least one organization before activating the subscription.',
  'subscription must have at least one module enabled':
    'Enable at least one module before activating the subscription.',
  'subscription must have valid term dates': 'Set valid start and end dates before activating.',
  'end date must be after start date': 'End date must be after the start date.',
  'new end date must be after start date': 'New end date must be after the start date.',
  'number of users must be greater than 0': 'Number of users must be greater than zero.',
  'at least one platform access must be selected': 'Select at least one product for the subscription.',
  'the selected subscription is not linked to this organization.':
    'The selected subscription is not linked to this organization.',
  'one or more organizations not found': 'One or more organizations could not be found.',
  'incident must be work in progress or takedown completed to log mitigation hub events':
    'Mitigation events can only be logged for in-progress or completed incidents.',
  'customtitle is required for custom mitigation events': 'A title is required for custom mitigation events.',
  'at least one link is required': 'At least one link is required.',
  'forbidden. cve sync requires internal admin authorization.':
    'This action requires admin authorization.',
  'forbidden. internal users only.': 'This action is only available to internal users.',
  'forbidden. unable to resolve current user.': 'Could not verify your account. Please sign in again.',
  'forbidden. you can only view your own subscription access.':
    'You can only view access for your own subscription.',
  'cubevision is not included in your subscription': 'CubeVision is not included in your subscription.',
  'user binding for this subscription not found': 'This user is not linked to the selected subscription.',
  'vendor request not found': 'Vendor request not found.',
  'only pending requests can be approved': 'Only pending vendor requests can be approved.',
  'only pending requests can be rejected': 'Only pending vendor requests can be rejected.',
  'rejection reason is mandatory': 'A rejection reason is required.',
  'delivery job not found': 'Delivery job not found.',
  'webhook destination not found': 'Webhook destination not found.',
  'audit log not found': 'Audit log not found.',
  'taxii key not found.': 'TAXII key not found.',
  'valid clientid is required.': 'A valid client ID is required.',
  'valid client id is required.': 'A valid client ID is required.',
  'valid subscriptionid is required.': 'A valid subscription ID is required.',
  'valid subscription id is required.': 'A valid subscription ID is required.',
  'clientname is required.': 'Client name is required.',
  'client name is required.': 'Client name is required.',
  'dayofweek is required for weekly schedules (0=sunday … 6=saturday)':
    'Select a weekday for weekly schedules.',
  'dayofmonth is required for monthly and quarterly schedules':
    'Select a day of the month for this schedule.',
  'organization is missing org id; cannot build scheduled cubex report.':
    'This organization is missing required data for report generation.',
  'at least one query condition is required': 'Add at least one search condition.',
  'this incident has no url suitable for a screenshot.':
    'This incident has no URL available for a screenshot.',
  'delta must not be zero': 'Credit adjustment amount must not be zero.',
  'ip query parameter is required': 'IP address is required.',
  'domain query parameter is required': 'Domain is required.',
  'csv file is required': 'A CSV file is required.',
  'organizationid query parameter is required': 'Please select an organization.',
  'utf-16 big-endian csv files are not supported. please save the file as utf-8 csv.':
    'UTF-16 CSV files are not supported. Save the file as UTF-8 and try again.',
  'historical cve sync must run in background mode.':
    'Historical CVE sync must run in the background.',
  'unable to generate unique org code. too many organizations with similar names.':
    'Could not generate a unique organization code. Try a different name.',
  'no active subscription covers this organization.':
    'The selected organization is not linked to any subscription.',
  'no subscription covers this organization.':
    'The selected organization is not linked to any subscription.',
}

type PatternRule = {
  pattern: RegExp
  format: (match: RegExpMatchArray) => string
}

const BACKEND_PATTERN_RULES: PatternRule[] = [
  {
    pattern: /^You do not have permission to (.+?)\.?$/i,
    format: ([, phrase]) => refinePermissionPhrase(String(phrase)),
  },
  {
    pattern: /^You do not have access to organization \d+$/i,
    format: () => 'You do not have access to this organization.',
  },
  {
    pattern: /^(DRP|EASM|CUBEINTEL|CUBEVISION) is not included in your subscription$/i,
    format: ([, product]) =>
      `${PRODUCT_LABELS[product.toUpperCase()] ?? product} is not included in your subscription.`,
  },
  {
    pattern: /^The selected subscription does not include (DRP|EASM|CUBEINTEL|CUBEVISION) platform access\.$/i,
    format: ([, product]) =>
      `The selected subscription does not include ${PRODUCT_LABELS[product.toUpperCase()] ?? product} access.`,
  },
  {
    pattern: /^No (?:active )?subscription with (DRP|EASM|CUBEINTEL|CUBEVISION) access covers this organization\. Credits cannot be billed\.$/i,
    format: ([, product]) =>
      `${PRODUCT_LABELS[product.toUpperCase()] ?? product} billing is not configured for this organization.`,
  },
  {
    pattern: /^Multiple active subscriptions with (DRP|EASM|CUBEINTEL|CUBEVISION) access cover this organization; configure exactly one for credit billing\.$/i,
    format: ([, product]) =>
      `Multiple subscriptions include ${PRODUCT_LABELS[product.toUpperCase()] ?? product} for this organization. Configure exactly one in Global Settings.`,
  },
  {
    pattern: /^Unknown organization: .+$/i,
    format: () => 'The selected organization could not be found.',
  },
  {
    pattern: /^Unknown incident type: .+$/i,
    format: () => 'The selected incident type is not supported.',
  },
  {
    pattern: /^Unsupported platform: .+$/i,
    format: () => 'The selected product is not supported.',
  },
  {
    pattern: /^Unsupported urlscan field: .+$/i,
    format: () => 'One of the search fields is not supported.',
  },
  {
    pattern: /^Insufficient ([a-z_]+) usage on the selected subscription to release \d+\.$/i,
    format: ([, creditType]) =>
      `Not enough ${creditType.replace(/_/g, ' ')} usage on the selected subscription to release credits.`,
  },
  {
    pattern: /^Credit quantity must be greater than 0 for ([a-z_]+)$/i,
    format: ([, creditType]) =>
      `Credit quantity must be greater than zero for ${creditType.replace(/_/g, ' ')}.`,
  },
  {
    pattern: /^Subscription is not active\. Current status: .+$/i,
    format: () => 'This subscription is not active.',
  },
  {
    pattern: /^Failed to create request: .+$/i,
    format: () => 'Could not create the request. Please try again.',
  },
  {
    pattern: /^Failed to generate report PDF\. .+$/i,
    format: () => 'Could not generate the report PDF. Please try again.',
  },
  {
    pattern: /^Duplicate entry found at index \d+ for type .+$/i,
    format: () => 'A duplicate entry was found. Remove duplicates and try again.',
  },
  {
    pattern: /^Event ".+" is not available for webhooks$/i,
    format: () => 'One of the selected webhook events is not available.',
  },
  {
    pattern: /^Resolver ".+" has an invalid port$/i,
    format: () => 'One of the DNS resolvers has an invalid port.',
  },
  {
    pattern: /^Threat with incidentId .+ has no entity id$/i,
    format: () => 'Incident data is incomplete. Please contact support.',
  },
  {
    pattern: /^User with email .+ not found$/i,
    format: () => 'User not found.',
  },
  {
    pattern: /^User with ID \d+ not found$/i,
    format: () => 'User not found.',
  },
  {
    pattern: /^User not found$/i,
    format: () => 'User not found.',
  },
  {
    pattern: /^Organization with (?:org_id |ID |id )\S+ not found$/i,
    format: () => 'Organization not found.',
  },
  {
    pattern: /^Organization \d+ not found$/i,
    format: () => 'Organization not found.',
  },
  {
    pattern: /^Organization not found$/i,
    format: () => 'Organization not found.',
  },
  {
    pattern: /^Organization with domain or name ".+" not found$/i,
    format: () => 'Organization not found.',
  },
  {
    pattern: /^Subscription not found$/i,
    format: () => 'Subscription not found.',
  },
  {
    pattern: /^Subscription with ID \d+ not found$/i,
    format: () => 'Subscription not found.',
  },
  {
    pattern: /^Binding with ID \d+ not found$/i,
    format: () => 'User access binding not found.',
  },
  {
    pattern: /^Threat with incidentId .+ not found$/i,
    format: () => 'Incident not found.',
  },
  {
    pattern: /^Identifier not found(?: or removed)?$/i,
    format: () => 'Identifier not found.',
  },
  {
    pattern: /^VVIP profile not found(?: or removed)?$/i,
    format: () => 'VVIP profile not found.',
  },
  {
    pattern: /^Collection not found$/i,
    format: () => 'Collection not found.',
  },
  {
    pattern: /^Request not found$/i,
    format: () => 'Request not found.',
  },
  {
    pattern: /^Scheduled report not found$/i,
    format: () => 'Scheduled report not found.',
  },
  {
    pattern: /^SubmittedThreat with ID \d+ not found$/i,
    format: () => 'Submitted threat not found.',
  },
  {
    pattern: /^Note with ID \d+ not found$/i,
    format: () => 'Note not found.',
  },
  {
    pattern: /^Uptime monitor \d+ not found$/i,
    format: () => 'Uptime monitor not found.',
  },
  {
    pattern: /^DNS monitor with ID \d+ not found$/i,
    format: () => 'DNS monitor not found.',
  },
  {
    pattern: /^One or more uptime monitors were not found$/i,
    format: () => 'One or more uptime monitors could not be found.',
  },
  {
    pattern: /^Impersonated domain with ID \d+ not found$/i,
    format: () => 'Impersonated domain not found.',
  },
  {
    pattern: /^Brand impersonation with ID \d+ not found$/i,
    format: () => 'Brand impersonation record not found.',
  },
  {
    pattern: /^Discovery query \d+ not found$/i,
    format: () => 'Discovery query not found.',
  },
  {
    pattern: /^Run \d+ not found$/i,
    format: () => 'Discovery run not found.',
  },
  {
    pattern: /^Job with id \d+ not found$/i,
    format: () => 'Job not found.',
  },
  {
    pattern: /^Clean job with id \d+ not found$/i,
    format: () => 'Clean job not found.',
  },
  {
    pattern: /^User with email or username ".+" not found$/i,
    format: () => 'User not found.',
  },
  {
    pattern: /^Exposed (doc|email|token|repo|bucket|paste) with ID \d+ not found$/i,
    format: ([, kind]) => `Exposed ${kind} not found.`,
  },
  {
    pattern: /^Supporting document with ID \d+ not found for org_id .+$/i,
    format: () => 'Supporting document not found.',
  },
  {
    pattern: /^One or more collection IDs are invalid$/i,
    format: () => 'One or more selected collections are invalid.',
  },
  {
    pattern: /^entityIds must contain at least one organization ID$/i,
    format: () => 'Select at least one organization.',
  },
  {
    pattern: /^One or more assigned users do not exist$/i,
    format: () => 'One or more assigned users could not be found.',
  },
  {
    pattern: /^One or more subscriptions do not exist$/i,
    format: () => 'One or more subscriptions could not be found.',
  },
  {
    pattern: /^(.+?) with ID \d+ not found\.?$/i,
    format: ([, subject]) => `${subject.trim()} not found.`,
  },
]

function permissionLabel(key: string): string {
  const client = CLIENT_RBAC_PERMISSIONS.find((p) => p.key === key)
  if (client) return client.label.charAt(0).toLowerCase() + client.label.slice(1)
  const internal = INTERNAL_RBAC_PERMISSIONS.find((p) => p.key === key)
  if (internal) return internal.label.charAt(0).toLowerCase() + internal.label.slice(1)
  return key.replace(/_/g, ' ')
}

function joinPermissionLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? 'perform this action'
  if (labels.length === 2) return `${labels[0]} or ${labels[1]}`
  return `${labels.slice(0, -1).join(', ')}, or ${labels[labels.length - 1]}`
}

function refinePermissionPhrase(phrase: string): string {
  const parts = phrase.split(/\s+or\s+/i).map((part) => part.trim()).filter(Boolean)
  const labels = parts.map((part) => {
    const lower = part.toLowerCase()
    const key =
      PERMISSION_KEY_BY_PHRASE.get(lower) ??
      PERMISSION_KEY_BY_PHRASE.get(lower.replace(/\//g, '').replace(/\s+/g, ' ').trim())
    return key ? permissionLabel(key) : part
  })
  return `You do not have permission to ${joinPermissionLabels(labels)}.`
}

function isAlreadyUserFriendly(message: string): boolean {
  if (/^you do not have permission to /i.test(message)) return true
  if (/^you do not have access to this organization$/i.test(message)) return true
  if (/^you cannot /i.test(message)) return true
  if (/^contact your administrator/i.test(message)) return true
  if (/ limit reached/i.test(message)) return true
  if (/^no .+ credits remaining/i.test(message)) return true
  return false
}

/**
 * Maps drp-be API error strings to user-friendly frontend copy.
 */
export function formatBackendErrorMessage(message: string | undefined): string {
  if (!message || typeof message !== 'string') return message ?? ''
  const trimmed = message.trim()
  if (!trimmed) return trimmed

  if (isAlreadyUserFriendly(trimmed)) {
    const permissionMatch = trimmed.match(/^You do not have permission to (.+?)\.?$/i)
    if (permissionMatch) {
      return refinePermissionPhrase(String(permissionMatch[1]))
    }
    return trimmed
  }

  const normalizedKey = normalizeMessageKey(trimmed)
  const exact = EXACT_BACKEND_MESSAGES[normalizedKey]
  if (exact) return exact

  for (const rule of BACKEND_PATTERN_RULES) {
    const match = trimmed.match(rule.pattern)
    if (match) return rule.format(match)
  }

  return trimmed
}
