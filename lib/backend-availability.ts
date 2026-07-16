/**
 * Tracks backend outage-style failures (500 / gateway) and notifies the UI.
 */

export const BACKEND_UNAVAILABLE_EVENT = 'cybercube-backend-unavailable'
export const BACKEND_AVAILABLE_EVENT = 'cybercube-backend-available'

export type BackendUnavailableDetail = {
  status: number
  at: number
}

/** Statuses that indicate the API is broadly unhealthy (not a normal app error). */
const OUTAGE_STATUSES = new Set([500, 502, 503, 504])

/** Failures within this window count toward showing the overlay. */
const FAILURE_WINDOW_MS = 20_000
/** Require this many failures before showing (avoids one-off endpoint errors). */
const FAILURE_THRESHOLD = 2
/** Minimum time between re-emitting unavailable while already down. */
const REEMIT_COOLDOWN_MS = 8_000

let recentFailures: number[] = []
let isUnavailable = false
let lastUnavailableEmitAt = 0
let lastStatus = 502

function pruneFailures(now: number) {
  recentFailures = recentFailures.filter((t) => now - t < FAILURE_WINDOW_MS)
}

function emitUnavailable(status: number) {
  if (typeof window === 'undefined') return
  const now = Date.now()
  const statusChanged = lastStatus !== status
  lastStatus = status

  if (isUnavailable && now - lastUnavailableEmitAt < REEMIT_COOLDOWN_MS) {
    // Refresh UI only when the error type changes (e.g. 502 → 500).
    if (statusChanged) {
      window.dispatchEvent(
        new CustomEvent<BackendUnavailableDetail>(BACKEND_UNAVAILABLE_EVENT, {
          detail: { status, at: now },
        }),
      )
    }
    return
  }

  isUnavailable = true
  lastUnavailableEmitAt = now
  window.dispatchEvent(
    new CustomEvent<BackendUnavailableDetail>(BACKEND_UNAVAILABLE_EVENT, {
      detail: { status, at: now },
    }),
  )
}

function emitAvailable() {
  if (typeof window === 'undefined') return
  if (!isUnavailable && recentFailures.length === 0) return
  isUnavailable = false
  recentFailures = []
  lastUnavailableEmitAt = 0
  window.dispatchEvent(new CustomEvent(BACKEND_AVAILABLE_EVENT))
}

export function isGatewayStatus(status: number | undefined | null): boolean {
  return typeof status === 'number' && (status === 502 || status === 503 || status === 504)
}

export function isInternalServerStatus(status: number | undefined | null): boolean {
  return status === 500
}

/** True for 500 / 502 / 503 / 504 — statuses that should surface the global overlay. */
export function isBackendOutageStatus(status: number | undefined | null): boolean {
  return typeof status === 'number' && OUTAGE_STATUSES.has(status)
}

export function reportBackendGatewayFailure(status: number): void {
  if (!isBackendOutageStatus(status)) return
  if (typeof window === 'undefined') return

  const now = Date.now()
  pruneFailures(now)
  recentFailures.push(now)

  if (isUnavailable || recentFailures.length >= FAILURE_THRESHOLD) {
    emitUnavailable(status)
  }
}

export function reportBackendSuccess(): void {
  if (typeof window === 'undefined') return
  emitAvailable()
}

export function getBackendUnavailable(): boolean {
  return isUnavailable
}

export function getBackendUnavailableStatus(): number {
  return lastStatus
}

/** Force-show overlay (e.g. manual probe confirmed down). */
export function markBackendUnavailable(status = 502): void {
  emitUnavailable(status)
}

/** Force-clear overlay after a successful recovery probe. */
export function markBackendAvailable(): void {
  emitAvailable()
}
