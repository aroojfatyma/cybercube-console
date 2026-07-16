import { formatCreditErrorMessage } from '@/lib/credit-constants'
import { formatBackendErrorMessage } from '@/lib/backend-error-messages'
import { formatPermissionErrorMessage } from '@/lib/permission-error-messages'

export type UserFacingErrorOptions = {
  organizationName?: string | null
}

const GENERIC_FALLBACK = 'Something went wrong. Please try again.'

const GENERIC_HTTP_STATUS_TEXT = new Set([
  '',
  'forbidden',
  'unauthorized',
  'not found',
  'internal server error',
  'bad request',
  'request failed',
])

function isGenericHttpDetail(detail?: string): boolean {
  if (!detail) return true
  return GENERIC_HTTP_STATUS_TEXT.has(detail.trim().toLowerCase())
}

const EXACT_MESSAGE_REWRITES: Record<string, string> = {
  unauthorized: 'Please sign in to continue.',
  'unauthorized. please authenticate first.': 'Please sign in to continue.',
  'internal server error': GENERIC_FALLBACK,
  'internal access required': 'This action is only available to internal users.',
  'internal users only': 'This action is only available to internal users.',
  'client users must specify threatstatus': 'Please select a status.',
  'client users cannot set this threat status': 'You cannot set this status.',
}

function httpStatusMessage(status: number, fallback?: string): string {
  const detail = fallback?.trim()
  if (detail && !isGenericHttpDetail(detail)) {
    return detail
  }

  if (status === 401) return detail || 'Please sign in to continue.'
  if (status === 403) return detail || 'Forbidden'
  if (status === 404) return detail || 'The requested item could not be found.'
  if (status === 408) return 'The request timed out. Please try again.'
  if (status === 409) return detail || 'This action conflicts with existing data. Please refresh and try again.'
  if (status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (status === 502 || status === 503 || status === 504) {
    return 'Our systems are briefly updating. Please try again in a moment.'
  }
  if (status === 500) {
    return 'Something went wrong on our end. Please try again in a moment.'
  }
  if (status >= 500) return detail || 'Something went wrong on our end. Please try again later.'
  if (status === 400) {
    return detail || 'The request could not be completed. Please check your input and try again.'
  }
  return detail || GENERIC_FALLBACK
}

function formatHttpStatusMessage(message: string): string | null {
  const trimmed = message.trim()

  const httpMatch = trimmed.match(/^HTTP (\d{3})(?::\s*(.+))?$/i)
  if (httpMatch) {
    const status = Number(httpMatch[1])
    const detail = httpMatch[2]?.trim()
    return httpStatusMessage(status, detail)
  }

  const fetchWithDetailMatch = trimmed.match(/^Failed to fetch (.+?): (\d{3})(?:\s+(.+))?$/i)
  if (fetchWithDetailMatch) {
    const subject = fetchWithDetailMatch[1].trim()
    const status = Number(fetchWithDetailMatch[2])
    const detail = fetchWithDetailMatch[3]?.trim()
    return `Could not load ${subject.toLowerCase()}. ${httpStatusMessage(status, detail)}`
  }

  const serverReturnedMatch = trimmed.match(/^Server returned (\d{3})(?:\s+(.+))?$/i)
  if (serverReturnedMatch) {
    const detail = serverReturnedMatch[2]?.trim()
    return httpStatusMessage(Number(serverReturnedMatch[1]), detail)
  }

  const returnedStatusMatch = trimmed.match(/^(.+?) returned (\d{3})(?:\s+(.+))?$/i)
  if (returnedStatusMatch) {
    const subject = returnedStatusMatch[1].trim()
    const status = Number(returnedStatusMatch[2])
    const detail = returnedStatusMatch[3]?.trim()
    return `Could not load ${subject.toLowerCase()}. ${httpStatusMessage(status, detail)}`
  }

  const fetchStatusMatch = trimmed.match(/^Failed to fetch: (\d{3})(?:\s+(.+))?$/i)
  if (fetchStatusMatch) {
    return httpStatusMessage(Number(fetchStatusMatch[1]), fetchStatusMatch[2]?.trim())
  }

  const apiErrorMatch = trimmed.match(/^API error: (\d{3})(?:\s+(.+))?$/i)
  if (apiErrorMatch) {
    return httpStatusMessage(Number(apiErrorMatch[1]), apiErrorMatch[2]?.trim())
  }

  const apiNamedErrorMatch = trimmed.match(/^(.+?) API error: (\d{3})(?:\s+\S+)?(?:\s*-\s*(.+))?$/i)
  if (apiNamedErrorMatch) {
    const status = Number(apiNamedErrorMatch[2])
    const detail = apiNamedErrorMatch[3]?.trim()
    return httpStatusMessage(status, detail)
  }

  const syncFailedMatch = trimmed.match(/^(.+?) failed with status (\d{3})(?:\s+(.+))?$/i)
  if (syncFailedMatch) {
    const action = syncFailedMatch[1].trim()
    const status = Number(syncFailedMatch[2])
    const detail = syncFailedMatch[3]?.trim()
    return `${action} failed. ${httpStatusMessage(status, detail)}`
  }

  const emitFailedMatch = trimmed.match(/^DRP emit-event failed (\d{3}):(?:\s*(.+))?/i)
  if (emitFailedMatch) {
    return httpStatusMessage(Number(emitFailedMatch[1]), emitFailedMatch[2]?.trim())
  }

  const requestFailedMatch = trimmed.match(/^HTTP (\d{3}): Request failed(?:\s+(.+))?$/i)
  if (requestFailedMatch) {
    return httpStatusMessage(Number(requestFailedMatch[1]), requestFailedMatch[2]?.trim())
  }

  return null
}

function formatInfrastructureMessage(message: string): string | null {
  const trimmed = message.trim()

  if (/^request timeout after \d+ms\. please try again\.$/i.test(trimmed)) {
    return 'The request timed out. Please try again.'
  }

  if (/^request timeout after \d+ms$/i.test(trimmed)) {
    return 'The request timed out. Please try again.'
  }

  if (trimmed === 'Network error. Please check your connection.') {
    return trimmed
  }

  if (/^network error: unable to reach api server at/i.test(trimmed)) {
    return 'Unable to reach the server. Please check your connection and try again.'
  }

  if (trimmed === 'Request failed after all retries') {
    return GENERIC_FALLBACK
  }

  if (/^invalid scope type:/i.test(trimmed)) {
    return 'The selected scope is not valid.'
  }

  if (/^org_id is required$/i.test(trimmed)) {
    return 'Please select an organization before continuing.'
  }

  return null
}

/**
 * Converts API, RBAC, credit, HTTP, and infrastructure errors into user-friendly copy.
 */
export function formatUserFacingErrorMessage(
  message: string | undefined,
  options?: UserFacingErrorOptions,
): string {
  if (!message || typeof message !== 'string') return message ?? ''
  const trimmed = message.trim()
  if (!trimmed) return trimmed

  const permissionFormatted = formatPermissionErrorMessage(trimmed)
  if (permissionFormatted !== trimmed) return permissionFormatted

  const backendFormatted = formatBackendErrorMessage(trimmed)
  if (backendFormatted !== trimmed) return backendFormatted

  const creditFormatted = formatCreditErrorMessage(trimmed, {
    organizationName: options?.organizationName,
  })
  if (creditFormatted !== trimmed) return creditFormatted

  const exactRewrite = EXACT_MESSAGE_REWRITES[trimmed.toLowerCase()]
  if (exactRewrite) return exactRewrite

  const httpFormatted = formatHttpStatusMessage(trimmed)
  if (httpFormatted) return httpFormatted

  const infraFormatted = formatInfrastructureMessage(trimmed)
  if (infraFormatted) return infraFormatted

  return trimmed
}

/** Formats errors from raw `fetch` calls that bypass `apiClient`. */
export function formatFetchErrorMessage(
  subject: string,
  response: { status: number; statusText?: string },
  apiError?: string | null,
): string {
  if (apiError) return formatUserFacingErrorMessage(apiError)
  const statusText = response.statusText ? ` ${response.statusText}` : ''
  return `Failed to fetch ${subject}: ${response.status}${statusText}`.trim()
}
