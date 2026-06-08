/**
 * Types aligned with **cybercube-drp-be** `src/tprm/` (JWT: `Authorization: Bearer`).
 *
 * ## Routes (TprmController)
 * | Method | Path | Purpose |
 * |--------|------|---------|
 * | POST | `/tprm/vendor-requests` | CreateVendorRequestsDto `{ clientOrganizationId, domainsText, note? }` — `note` is optional and not persisted in v1. |
 * | GET | `/tprm/vendor-requests` | List requests; optional `clientOrganizationId` repeated or comma-separated; omit = all accessible orgs. |
 * | PATCH | `/tprm/vendor-requests/:id/approve` | Internal approve. |
 * | PATCH | `/tprm/vendor-requests/:id/reject` | RejectVendorRequestDto `{ reason }` (not `rejectionReason`). |
 * | GET | `/tprm/vendors` | Approved vendors; same `clientOrganizationId` query rules as vendor-requests. |
 * | PATCH | `/tprm/vendors/:id/risk-tier` | UpdateVendorRiskTierDto `{ riskTier }` — `Low` \| `Medium` \| `High` \| `Critical`. |
 * | GET | `/tprm/dashboard` | **Required** `startDate` (ISO 8601 date/datetime). Optional `endDate` (defaults server-side to now). Optional `clientOrganizationId` (repeated/comma), optional `vendorIds` (repeated/comma). Client-org–scoped aggregates. |
 * | GET | `/tprm/vendor-dashboard` | Same query params and response as `/tprm/dashboard`; nuclei / CubeX counts use **vendor** org profiles (TPRM vendor risk UI). |
 * | GET | `/tprm/vendors/:id/details` | Vendor detail card (scores, exposure, score history). |
 *
 * Console `api-client` sends repeated query keys for org ids; responses are normalized in `tprm-normalize.ts`.
 *
 * ## Dashboard semantics (TprmDashboardService)
 * - `highRiskVendorsCount`: **Critical** tier only, among vendors with a linked vendor org profile.
 * - `overallSecurityScore`: average `easm_org_score` over linked vendor orgs only; `null` if none.
 * - `severityBreakdown` / `issueTypeCounts`: CubeSight aggregates for linked vendor orgs only.
 * - `riskTierBreakdown` / `totalVendors`: all approved vendor rows in scope (including unlinked).
 * - `adversaryClaimsCount`: currently always `0` in service until CubeIntel is wired; `adversaryClaims` on details is `[]` likewise.
 */

export type TprmRiskTier = 'Low' | 'Medium' | 'High' | 'Critical'

export interface TprmVendorRequest {
  id: number
  clientOrganizationId: number
  requestedDomain: string
  status: 'pending' | 'approved' | 'rejected'
  requestedByUserId: number | null
  reviewedByUserId: number | null
  reviewedAt: string | null
  rejectionReason: string | null
  createdAt: string
  updatedAt: string
  clientOrganization?: {
    id: number
    brandName?: string | null
    org_id?: string
  }
}

/** Org fields used for TPRM vendor directory industry / EASM score (linked vendor org profile only). */
export type TprmVendorMetricsOrg = {
  id?: number
  brandName?: string | null
  industry?: string | string[] | null
  /** drp-be Organization entity uses snake_case in JSON. */
  easm_org_score?: number | string | null
} | null

export interface TprmOrganizationVendor {
  id: number
  clientOrganizationId: number
  vendorDomain: string
  vendorOrganizationId: number | null
  riskTier: TprmRiskTier
  createdFromRequestId: number | null
  createdByUserId: number | null
  createdAt: string
  updatedAt: string
  /** May be present on list responses; not used for vendor directory industry/score (see `vendorOrganization`). */
  clientOrganization?: TprmVendorMetricsOrg
  vendorOrganization?: TprmVendorMetricsOrg
}

export interface TprmDashboardResponse {
  overallSecurityScore: number | null
  /** Critical-tier vendor count (linked org only); see module comment. */
  highRiskVendorsCount: number
  criticalAndHighFindingsCount: number
  totalVendors: number
  severityBreakdown: {
    critical: number
    high: number
    medium: number
    low: number
    info: number
  }
  riskTierBreakdown: Record<string, number>
  issueTypeCounts: Record<string, number>
  breachedCredentialsCount: number
  infostealerLogsCount: number
  adversaryClaimsCount: number
  vendorsWithoutOrganizationCount?: number
}

/** GET /organizations/:id/score-history (drp-be) */
export type OrganizationSecurityScoreHistoryPoint = {
  date: string
  securityScore: number | null
}

export interface TprmVendorDetailsResponse {
  vendorRowId: number
  vendorDomain: string
  vendorName: string | null
  industry: string[] | null
  hasOrganizationProfile: boolean
  currentSecurityScore: number | null
  riskTier: string
  severityBreakdown: Record<string, number>
  issueTypeCounts: Record<string, number>
  securityScoreOverTime: { date: string; securityScore: number | null }[]
  breachedCredentialsCount: number
  infostealerLogsCount: number
  adversaryClaims: { id: string; summary: string; observedAt: string | null }[]
}
