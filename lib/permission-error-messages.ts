import { CLIENT_RBAC_PERMISSIONS } from '@/lib/client-rbac-matrix'
import { INTERNAL_RBAC_PERMISSIONS } from '@/lib/internal-rbac-matrix'

const PERMISSION_LABELS = new Map<string, string>()
for (const permission of CLIENT_RBAC_PERMISSIONS) {
  PERMISSION_LABELS.set(permission.key, permission.label)
}
for (const permission of INTERNAL_RBAC_PERMISSIONS) {
  PERMISSION_LABELS.set(permission.key, permission.label)
}

const CUBESIGHT_ACTION_LABELS: Record<string, string> = {
  view_findings: 'view findings',
  create_issue: 'create issues',
  edit_issue: 'edit issues',
  change_issue_severity: 'change issue severity',
  rescan_issue: 'rescan issues',
  add_asset: 'add assets',
  edit_asset: 'edit assets',
  remove_asset: 'remove assets',
  approve_asset_request: 'approve asset requests',
  request_asset: 'request assets',
  create_remediation: 'create remediation items',
  edit_remediation: 'edit remediation items',
  update_remediation_status: 'update remediation status',
  manage_dns: 'manage DNS monitoring',
  request_vendor: 'request vendors',
  approve_vendor: 'approve vendor requests',
  rescan_vendor: 'rescan vendors',
}

const CUBEINTEL_ACTION_LABELS: Record<string, string> = {
  manage_claims: 'manage adversary claims',
  sync_news: 'sync news intelligence',
  manage_integrations: 'manage CubeIntel integrations',
}

const CUBEVISION_ACTION_LABELS: Record<string, string> = {
  manage_collections: 'manage collections',
  change_incident_status: 'change incident status',
}

const GENERIC_ACCESS_MESSAGES: Record<string, string> = {
  'internal access required': 'This action is only available to internal users.',
  'internal role required': 'Your account does not have the required role for this action.',
  'client role required': 'Your account does not have the required role for this action.',
  'authentication required': 'Please sign in to continue.',
  'forbidden organization scope': 'You do not have access to this organization.',
  'user is outside your subscription scope': 'This user is outside your subscription.',
  'user is outside your organization scope': 'This user is outside your organization.',
  'subscription context required': 'Select a subscription and try again.',
  'only internal users may delete accounts': 'Only internal users can delete accounts.',
  'only internal users may update or delete submitted threats':
    'Only internal users can update or delete submitted threats.',
  'client users cannot manage internal accounts': 'You cannot manage internal user accounts.',
}

function permissionLabel(key: string): string {
  const label = PERMISSION_LABELS.get(key)
  if (label) return label.charAt(0).toLowerCase() + label.slice(1)
  return key.replace(/_/g, ' ')
}

function joinPermissionLabels(labels: string[]): string {
  if (labels.length === 0) return 'perform this action'
  if (labels.length === 1) return labels[0]
  if (labels.length === 2) return `${labels[0]} or ${labels[1]}`
  return `${labels.slice(0, -1).join(', ')}, or ${labels[labels.length - 1]}`
}

function permissionDeniedMessage(keys: string[]): string {
  const labels = keys.map(permissionLabel)
  return `You do not have permission to ${joinPermissionLabels(labels)}.`
}

function actionDeniedMessage(actionLabels: Record<string, string>, action: string): string {
  const label = actionLabels[action] ?? action.replace(/_/g, ' ')
  return `You do not have permission to ${label}.`
}

/**
 * Converts backend RBAC / access-denied messages into user-friendly copy.
 */
export function formatPermissionErrorMessage(message: string | undefined): string {
  if (!message || typeof message !== 'string') return message ?? ''
  const trimmed = message.trim()
  if (!trimmed) return trimmed

  const missingPermissionMatch = trimmed.match(/^Missing permission:\s*(.+)$/i)
  if (missingPermissionMatch) {
    const keys = missingPermissionMatch[1]
      .split(/\s+or\s+/i)
      .map((key) => key.trim())
      .filter(Boolean)
    return permissionDeniedMessage(keys)
  }

  const cubeSightMatch = trimmed.match(/^Missing CubeSight permission for action:\s*(.+)$/i)
  if (cubeSightMatch) {
    return actionDeniedMessage(CUBESIGHT_ACTION_LABELS, cubeSightMatch[1].trim())
  }

  const cubeIntelMatch = trimmed.match(/^Missing CubeIntel permission for action:\s*(.+)$/i)
  if (cubeIntelMatch) {
    return actionDeniedMessage(CUBEINTEL_ACTION_LABELS, cubeIntelMatch[1].trim())
  }

  const cubeVisionMatch = trimmed.match(/^Missing CubeVision permission for action:\s*(.+)$/i)
  if (cubeVisionMatch) {
    return actionDeniedMessage(CUBEVISION_ACTION_LABELS, cubeVisionMatch[1].trim())
  }

  const clientFieldMatch = trimmed.match(/^Client users cannot update field:\s*(.+)$/i)
  if (clientFieldMatch) {
    const field = clientFieldMatch[1].trim().replace(/_/g, ' ')
    return `You cannot update ${field}.`
  }

  const generic = GENERIC_ACCESS_MESSAGES[trimmed.toLowerCase()]
  if (generic) return generic

  return trimmed
}
