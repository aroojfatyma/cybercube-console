/**
 * Coerce drp-be /tprm JSON into the shapes expected by the UI.
 * Backend DTOs are stable, but proxies or partial payloads should not break renders.
 */

import type {
  TprmDashboardResponse,
  TprmOrganizationVendor,
  TprmRiskTier,
  TprmVendorDetailsResponse,
  TprmVendorRequest,
} from './tprm-types'

const RISK_TIERS = new Set<string>(['Low', 'Medium', 'High', 'Critical'])

function num(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : fallback
}

function recordNumMap(v: unknown): Record<string, number> {
  if (!v || typeof v !== 'object') return {}
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>).map(([k, val]) => [k, num(val, 0)]),
  )
}

/** GET `/tprm/dashboard` or `/tprm/vendor-dashboard` → {@link TprmDashboardResponse} */
export function normalizeTprmDashboard(raw: unknown): TprmDashboardResponse | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const sev = o.severityBreakdown && typeof o.severityBreakdown === 'object' ? o.severityBreakdown : {}
  const s = sev as Record<string, unknown>
  const without = o.vendorsWithoutOrganizationCount
  const overallRaw = o.overallSecurityScore
  let overallSecurityScore: number | null = null
  if (overallRaw !== null && overallRaw !== undefined) {
    const n = num(overallRaw, NaN)
    if (Number.isFinite(n)) overallSecurityScore = n
  }
  return {
    overallSecurityScore,
    highRiskVendorsCount: num(o.highRiskVendorsCount, 0),
    criticalAndHighFindingsCount: num(o.criticalAndHighFindingsCount, 0),
    totalVendors: num(o.totalVendors, 0),
    severityBreakdown: {
      critical: num(s.critical, 0),
      high: num(s.high, 0),
      medium: num(s.medium, 0),
      low: num(s.low, 0),
      info: num(s.info, 0),
    },
    riskTierBreakdown: recordNumMap(o.riskTierBreakdown),
    issueTypeCounts: recordNumMap(o.issueTypeCounts),
    breachedCredentialsCount: num(o.breachedCredentialsCount, 0),
    infostealerLogsCount: num(o.infostealerLogsCount, 0),
    adversaryClaimsCount: num(o.adversaryClaimsCount, 0),
    vendorsWithoutOrganizationCount:
      without === null || without === undefined ? undefined : num(without, 0),
  }
}

function coerceRiskTier(v: unknown): TprmRiskTier {
  const s = typeof v === 'string' ? v : String(v ?? '')
  return RISK_TIERS.has(s) ? (s as TprmRiskTier) : 'Low'
}

/** GET /tprm/vendors → list rows */
export function normalizeTprmOrganizationVendor(raw: unknown): TprmOrganizationVendor | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = num(r.id, NaN)
  const clientOrganizationId = num(r.clientOrganizationId, NaN)
  if (!Number.isFinite(id) || !Number.isFinite(clientOrganizationId)) return null
  const vendorDomain = typeof r.vendorDomain === 'string' ? r.vendorDomain : String(r.vendorDomain ?? '')
  return {
    id,
    clientOrganizationId,
    vendorDomain,
    vendorOrganizationId:
      r.vendorOrganizationId === null || r.vendorOrganizationId === undefined
        ? null
        : (() => {
            const n = num(r.vendorOrganizationId, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    riskTier: coerceRiskTier(r.riskTier),
    createdFromRequestId:
      r.createdFromRequestId === null || r.createdFromRequestId === undefined
        ? null
        : (() => {
            const n = num(r.createdFromRequestId, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    createdByUserId:
      r.createdByUserId === null || r.createdByUserId === undefined
        ? null
        : (() => {
            const n = num(r.createdByUserId, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : String(r.createdAt ?? ''),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : String(r.updatedAt ?? ''),
    clientOrganization: (r.clientOrganization ?? null) as TprmOrganizationVendor['clientOrganization'],
    vendorOrganization: (r.vendorOrganization ?? null) as TprmOrganizationVendor['vendorOrganization'],
  }
}

export function normalizeTprmOrganizationVendorList(raw: unknown): TprmOrganizationVendor[] {
  if (!Array.isArray(raw)) return []
  return raw.map(normalizeTprmOrganizationVendor).filter((x): x is TprmOrganizationVendor => x != null)
}

/** GET /tprm/vendors/:id/details */
export function normalizeTprmVendorDetails(raw: unknown): TprmVendorDetailsResponse | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const vendorRowId = num(o.vendorRowId, NaN)
  if (!Number.isFinite(vendorRowId)) return null
  const vendorDomain = typeof o.vendorDomain === 'string' ? o.vendorDomain : String(o.vendorDomain ?? '')
  const histRaw = o.securityScoreOverTime
  const securityScoreOverTime = Array.isArray(histRaw)
    ? histRaw.map((p) => {
        if (!p || typeof p !== 'object') return { date: '', securityScore: null as number | null }
        const q = p as Record<string, unknown>
        return {
          date: typeof q.date === 'string' ? q.date : String(q.date ?? ''),
          securityScore:
            q.securityScore === null || q.securityScore === undefined
              ? null
              : (() => {
                  const n = num(q.securityScore, NaN)
                  return Number.isFinite(n) ? n : null
                })(),
        }
      })
    : []
  const claimsRaw = o.adversaryClaims
  const adversaryClaims = Array.isArray(claimsRaw)
    ? claimsRaw.map((c) => {
        if (!c || typeof c !== 'object') {
          return { id: '', summary: '', observedAt: null as string | null }
        }
        const x = c as Record<string, unknown>
        return {
          id: typeof x.id === 'string' ? x.id : String(x.id ?? ''),
          summary: typeof x.summary === 'string' ? x.summary : String(x.summary ?? ''),
          observedAt:
            x.observedAt === null || x.observedAt === undefined
              ? null
              : typeof x.observedAt === 'string'
                ? x.observedAt
                : String(x.observedAt),
        }
      })
    : []
  return {
    vendorRowId,
    vendorDomain,
    vendorName: o.vendorName === null || o.vendorName === undefined ? null : String(o.vendorName),
    industry: Array.isArray(o.industry) ? (o.industry as string[]) : o.industry ? [String(o.industry)] : null,
    hasOrganizationProfile: Boolean(o.hasOrganizationProfile),
    currentSecurityScore:
      o.currentSecurityScore === null || o.currentSecurityScore === undefined
        ? null
        : (() => {
            const n = num(o.currentSecurityScore, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    riskTier: typeof o.riskTier === 'string' ? o.riskTier : String(o.riskTier ?? ''),
    severityBreakdown: recordNumMap(o.severityBreakdown),
    issueTypeCounts: recordNumMap(o.issueTypeCounts),
    securityScoreOverTime,
    breachedCredentialsCount: num(o.breachedCredentialsCount, 0),
    infostealerLogsCount: num(o.infostealerLogsCount, 0),
    adversaryClaims,
  }
}

export function normalizeTprmVendorRequest(raw: unknown): TprmVendorRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = num(r.id, NaN)
  if (!Number.isFinite(id)) return null
  const status = typeof r.status === 'string' ? r.status : String(r.status ?? '')
  return {
    id,
    clientOrganizationId: num(r.clientOrganizationId, 0),
    requestedDomain: typeof r.requestedDomain === 'string' ? r.requestedDomain : String(r.requestedDomain ?? ''),
    status: status as TprmVendorRequest['status'],
    requestedByUserId:
      r.requestedByUserId === null || r.requestedByUserId === undefined
        ? null
        : (() => {
            const n = num(r.requestedByUserId, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    reviewedByUserId:
      r.reviewedByUserId === null || r.reviewedByUserId === undefined
        ? null
        : (() => {
            const n = num(r.reviewedByUserId, NaN)
            return Number.isFinite(n) ? n : null
          })(),
    reviewedAt:
      r.reviewedAt === null || r.reviewedAt === undefined
        ? null
        : typeof r.reviewedAt === 'string'
          ? r.reviewedAt
          : String(r.reviewedAt),
    rejectionReason:
      r.rejectionReason === null || r.rejectionReason === undefined
        ? null
        : String(r.rejectionReason),
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : String(r.createdAt ?? ''),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : String(r.updatedAt ?? ''),
    clientOrganization: r.clientOrganization as TprmVendorRequest['clientOrganization'],
  }
}

export function normalizeTprmVendorRequestList(raw: unknown): TprmVendorRequest[] {
  if (!Array.isArray(raw)) return []
  return raw.map(normalizeTprmVendorRequest).filter((x): x is TprmVendorRequest => x != null)
}
