/**
 * Types aligned with drp-be /tprm (see Swagger). Field names match API JSON.
 *
 * GET /tprm/vendors, /tprm/dashboard, /tprm/vendor-requests: optional `clientOrganizationId` as comma-separated numeric ids **or** repeated keys (`clientOrganizationId=1&clientOrganizationId=2`); drp-be parses both. Console `api-client` uses repeated keys. Omit for all accessible orgs.
 *
 * Note: POST /tprm/vendor-requests uses CreateVendorRequestsDto:
 *   { clientOrganizationId, domainsText, note? }
 * PATCH reject body: RejectVendorRequestDto { reason } (not rejectionReason).
 * PATCH risk tier: { riskTier: "Low" | "Medium" | "High" | "Critical" }.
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

/** Org fields used for TPRM industry / EASM score (vendor profile or, when unlinked, client org on the row). */
export type TprmVendorMetricsOrg = {
  id?: number
  brandName?: string | null
  industry?: string | string[] | null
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
  /** Populated on list responses; used for industry/score when vendorOrganization is null. */
  clientOrganization?: TprmVendorMetricsOrg
  vendorOrganization?: TprmVendorMetricsOrg
}

export interface TprmDashboardResponse {
  overallSecurityScore: number | null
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
