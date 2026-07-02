/**
 * Client-side validation mirrors drp-be tprm-domain.util rules for early feedback.
 */

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

export function normalizeVendorDomainLine(raw: string): string {
  return raw.trim().toLowerCase().replace(/\.+$/, '')
}

/** Unique non-empty lines in order (same dedupe semantics as backend parseDomainsMultiline). */
export function parseDomainLinesFromText(text: string): string[] {
  const lines = text.split(/\r?\n/)
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const n = normalizeVendorDomainLine(line)
    if (!n) continue
    if (seen.has(n)) continue
    seen.add(n)
    out.push(n)
  }
  return out
}

/** Returns a user-facing error string, or null if the line is valid. */
export function validateSingleDomain(domain: string): string | null {
  if (!domain || domain.length > 253) {
    return 'Each domain must be non-empty and at most 253 characters.'
  }
  if (
    domain.includes('://') ||
    domain.includes('/') ||
    domain.includes('?') ||
    domain.includes('#')
  ) {
    return 'Enter hostnames only (no URLs).'
  }
  if (/\s/.test(domain)) {
    return 'Domains must not contain spaces.'
  }
  if (!domain.includes('.')) {
    return 'Use a valid domain (e.g. vendor.com), not a company name alone.'
  }
  if (!DOMAIN_RE.test(domain)) {
    return 'Invalid domain format.'
  }
  return null
}

export function validateDomainList(domains: string[]): string | null {
  for (const d of domains) {
    const err = validateSingleDomain(d)
    if (err) return err
  }
  return null
}

/** Active / PoC / Grace / Draft — same as drp-be getTprmVendorLimitForOrganization. */
const TPRM_QUOTA_VALID_STATUSES = new Set(['active', 'poc', 'grace', 'draft'])

function subscriptionStatusNorm(s: unknown): string {
  return String(s ?? '')
    .trim()
    .toLowerCase()
}

/** Read TPRM cap from one subscription row (API camelCase or snake_case). */
export function pickTprmVendorLimitFromSubscriptionRow(sub: unknown): number | undefined {
  if (!sub || typeof sub !== 'object') return undefined
  const o = sub as Record<string, unknown>
  const raw = o.tprmVendorLimit ?? o.tprm_vendor_limit
  if (raw === null || raw === undefined) return undefined
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n < 0) return undefined
  return Math.floor(n)
}

/** Active / PoC / Grace — used for TPRM vendor quota from subscription list. */
export function isSubscriptionRowTprmStatusEligible(sub: unknown): boolean {
  if (!sub || typeof sub !== 'object') return false
  const o = sub as Record<string, unknown>
  return TPRM_QUOTA_VALID_STATUSES.has(subscriptionStatusNorm(o.status))
}

/**
 * Whether this subscription row counts toward TPRM quota preview (status only; product spec §5).
 * @deprecated Prefer {@link isSubscriptionRowTprmStatusEligible} — names are equivalent.
 */
export function isSubscriptionRowValidForTprmQuota(sub: unknown): boolean {
  return isSubscriptionRowTprmStatusEligible(sub)
}

export type TprmQuotaFromSubscriptions =
  | { kind: 'finite'; limit: number }
  | { kind: 'unlimited' }
  | { kind: 'unknown' }

/**
 * Vendor limit for quota preview: max finite `tprmVendorLimit` among eligible-status rows from
 * GET /subscriptions/by-organization/:id (covers primary org + subscription_organizations). Matches drp-be.
 * Effective slots used against that limit = approved vendors + pending requests for the org (server-side).
 */
export function getTprmQuotaFromPrimaryOrganizationSubscriptions(
  subs: unknown[] | null | undefined,
): TprmQuotaFromSubscriptions {
  if (!Array.isArray(subs) || subs.length === 0) {
    return { kind: 'unknown' }
  }
  const valid = subs.filter((s) => isSubscriptionRowTprmStatusEligible(s))
  if (valid.length === 0) {
    return { kind: 'finite', limit: 0 }
  }
  const finite: number[] = []
  for (const s of valid) {
    const lim = pickTprmVendorLimitFromSubscriptionRow(s)
    if (lim !== undefined) finite.push(lim)
  }
  if (finite.length === 0) {
    return { kind: 'unlimited' }
  }
  return { kind: 'finite', limit: Math.max(...finite) }
}

/** @deprecated Use getTprmQuotaFromPrimaryOrganizationSubscriptions for quota UX. */
export function getMaxTprmVendorLimitFromSubscriptions(
  subs: { tprmVendorLimit?: number | null; tprm_vendor_limit?: number | null }[] | null | undefined,
): number | null {
  const q = getTprmQuotaFromPrimaryOrganizationSubscriptions(subs as unknown[])
  if (q.kind === 'unlimited') return null
  if (q.kind === 'unknown') return null
  return q.limit
}
