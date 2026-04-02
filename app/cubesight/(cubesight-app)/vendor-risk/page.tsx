'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, Eye, AlertTriangle, Activity, Users, Shield } from 'lucide-react'
import { ComplianceSecurityGauge } from '@/components/compliance/security-gauge'
import { ComplianceRiskCategoryChart } from '@/components/compliance/risk-category-chart'
import { ComplianceRiskTierPie } from '@/components/compliance/risk-tier-pie'
import { ComplianceExposureCards } from '@/components/compliance/exposure-cards'
import { ComplianceKpiSparklineCard } from '@/components/compliance/kpi-sparkline-card'
import { ComplianceAddVendorModal } from '@/components/compliance/add-vendor-modal'
import { TprmVendorRequestsDialog } from '@/components/tprm/vendor-requests-dialog'
import { apiClient } from '@/lib/api-client'
import type {
  TprmDashboardResponse,
  TprmOrganizationVendor,
  TprmRiskTier,
  TprmVendorMetricsOrg,
} from '@/lib/tprm-types'
import { useCurrentUserProfile } from '@/hooks/use-current-user-profile'
import { useCubeSightUI } from '@/hooks/use-cubesight-ui'
import { useOrganizations } from '@/hooks/use-organizations'

function pickOrgScore(org: TprmVendorMetricsOrg): number | null {
  if (!org) return null
  const raw = (org as { easm_org_score?: number | string | null; easmOrgScore?: number | null }).easm_org_score
  const alt = (org as { easmOrgScore?: number | null }).easmOrgScore
  const n = raw != null ? Number(raw) : alt != null ? Number(alt) : NaN
  return Number.isFinite(n) ? n : null
}

function pickIndustry(org: TprmVendorMetricsOrg): string {
  if (!org) return 'N/A'
  const ind = (org as { industry?: string | string[] | null }).industry
  if (Array.isArray(ind)) {
    const s = ind.filter(Boolean).join(', ')
    return s || 'N/A'
  }
  if (typeof ind === 'string' && ind.trim()) return ind
  return 'N/A'
}

/** Prefer linked vendor org; otherwise client org on the row (API includes both when vendor is unlinked). */
function vendorMetricsOrg(row: TprmOrganizationVendor): TprmVendorMetricsOrg {
  return row.vendorOrganization ?? row.clientOrganization ?? null
}

function vendorDisplayName(row: TprmOrganizationVendor): string {
  const n = row.vendorOrganization?.brandName
  if (typeof n === 'string' && n.trim()) return n.trim()
  return row.vendorDomain
}

export default function VendorRiskPage() {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const { isInternalUser, isClientUser } = useCurrentUserProfile()

  /**
   * Matches dashboard-style org filtering: empty selection in header = all accessible orgs;
   * one or more numeric ids are sent comma-separated to TPRM APIs (drp-be).
   */
  const orgScope = useMemo((): { mode: 'all' } | { mode: 'scoped'; ids: number[] } | { mode: 'invalid' } => {
    if (selectedOrganizations.length === 0) return { mode: 'all' }
    const ids = selectedOrganizations
      .map((sid) => {
        if (typeof sid === 'number' && Number.isInteger(sid) && sid >= 1) return sid
        const org = organizations.find((o) => o.numericId === sid || String(o.id) === String(sid))
        return org?.numericId
      })
      .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1)
    const uniq = [...new Set(ids)]
    if (uniq.length === 0) return { mode: 'invalid' }
    return { mode: 'scoped', ids: uniq }
  }, [selectedOrganizations, organizations])

  const scopeIdsForApi = orgScope.mode === 'scoped' ? orgScope.ids : undefined
  const addVendorTargetOrgId = orgScope.mode === 'scoped' ? orgScope.ids[0] : null

  const [dashboard, setDashboard] = useState<TprmDashboardResponse | null>(null)
  const [vendors, setVendors] = useState<TprmOrganizationVendor[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [addVendorOpen, setAddVendorOpen] = useState(false)
  const [requestsOpen, setRequestsOpen] = useState(false)
  const [tierBusyId, setTierBusyId] = useState<number | null>(null)

  const refreshData = useCallback(
    async (options?: { background?: boolean }) => {
      if (orgScope.mode === 'invalid') {
        if (!options?.background) {
          setLoading(false)
          setLoadError('Could not resolve the selected organizations. Try again after the list loads.')
          setDashboard(null)
          setVendors([])
        }
        return
      }
      const background = options?.background === true
      if (!background) {
        setLoading(true)
        setLoadError(null)
      }
      try {
        const [dashRes, venRes] = await Promise.all([
          apiClient.getTprmDashboard(scopeIdsForApi),
          apiClient.getTprmVendors(scopeIdsForApi),
        ])

        if (dashRes.error) {
          if (!background) {
            setLoadError(dashRes.error)
            setDashboard(null)
          }
        } else {
          setDashboard(dashRes.data ?? null)
        }

        if (venRes.error) {
          if (!background) {
            setLoadError((prev) => prev ?? venRes.error ?? null)
            setVendors([])
          }
        } else {
          setVendors(Array.isArray(venRes.data) ? venRes.data : [])
        }
      } finally {
        if (!background) setLoading(false)
      }
    },
    [orgScope.mode, scopeIdsForApi],
  )

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  const handleVendorRequestsOpenChange = useCallback(
    (open: boolean) => {
      setRequestsOpen(open)
      if (open && orgScope.mode !== 'invalid') {
        void refreshData({ background: true })
      }
    },
    [orgScope.mode, refreshData],
  )

  const refreshAfterTprmMutation = useCallback(() => {
    void refreshData({ background: true })
  }, [refreshData])

  const addVendorApprovedCount = useMemo(() => {
    if (addVendorTargetOrgId == null) return 0
    return vendors.filter((v) => v.clientOrganizationId === addVendorTargetOrgId).length
  }, [vendors, addVendorTargetOrgId])

  const filteredVendors = useMemo(() => {
    if (!search.trim()) return vendors
    const q = search.toLowerCase()
    return vendors.filter((v) => {
      const name = vendorDisplayName(v).toLowerCase()
      const dom = v.vendorDomain.toLowerCase()
      const ind = pickIndustry(vendorMetricsOrg(v)).toLowerCase()
      return name.includes(q) || dom.includes(q) || ind.includes(q)
    })
  }, [vendors, search])

  const scoreBadgeClass = (score: number | null) => {
    if (score == null) return 'bg-muted text-muted-foreground border-border'
    if (score > 80) return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400'
    if (score > 50) return 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400'
    return 'bg-destructive/10 text-destructive border-destructive/20'
  }

  const tierSelectClass = (tier: TprmRiskTier) => {
    switch (tier) {
      case 'Low':
        return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      case 'Medium':
        return 'bg-amber-500/10 text-amber-600 border-amber-500/20'
      case 'High':
        return 'bg-destructive/10 text-destructive border-destructive/20'
      case 'Critical':
        return 'bg-destructive/20 text-destructive border-destructive/30'
      default:
        return ''
    }
  }

  const handleTierChange = async (id: number, tier: TprmRiskTier) => {
    setTierBusyId(id)
    const res = await apiClient.updateTprmVendorRiskTier(id, tier)
    setTierBusyId(null)
    if (res.error) {
      setLoadError(res.error)
      return
    }
    await refreshData({ background: true })
  }

  const avgScore = dashboard?.overallSecurityScore
  const exposureItems = dashboard
    ? [
        {
          count: dashboard.breachedCredentialsCount,
          label: 'Breached Credentials',
          icon: AlertTriangle,
          iconClass: 'text-destructive bg-destructive/10',
        },
        {
          count: dashboard.infostealerLogsCount,
          label: 'Infostealer Logs',
          icon: Shield,
          iconClass: 'text-amber-600 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-500/10',
        },
        {
          count: dashboard.adversaryClaimsCount,
          label: 'Adversary Claims (stub)',
          icon: Activity,
          iconClass: 'text-blue-600 bg-blue-500/10 dark:text-blue-400 dark:bg-blue-500/10',
        },
      ]
    : undefined

  const showAddVendor = isClientUser || isInternalUser

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Vendor Risk</h1>
                {orgScope.mode === 'all' && (
                  <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    All organizations are selected. Dashboard and vendor list include every org you can access.
                  </p>
                )}
                {orgScope.mode === 'scoped' && orgScope.ids.length > 1 && (
                  <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    Multiple organizations are selected. Metrics combine vendors from those orgs. Add vendor applies to
                    the first selected org; adjust the header if you need a different target.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-full border border-border bg-card/50 px-5 py-2.5 shadow-sm">
                  <div className="h-2 w-20 overflow-hidden rounded bg-muted">
                    <div
                      className="h-full rounded bg-primary transition-all"
                      style={{
                        width:
                          dashboard?.totalVendors && orgScope.mode !== 'invalid'
                            ? `${Math.min(100, (vendors.length / Math.max(1, vendors.length)) * 100)}%`
                            : '0%',
                      }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-foreground">
                    {loading ? '…' : `${vendors.length} approved vendor${vendors.length === 1 ? '' : 's'}`}
                  </span>
                  {dashboard?.vendorsWithoutOrganizationCount != null &&
                    dashboard.vendorsWithoutOrganizationCount > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {dashboard.vendorsWithoutOrganizationCount} without org profile (N/A metrics)
                      </span>
                    )}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Vendor requests"
                  onClick={() => handleVendorRequestsOpenChange(true)}
                >
                  <Eye className="h-[18px] w-[18px]" />
                </Button>
                {showAddVendor && addVendorTargetOrgId != null && (
                  <Button type="button" onClick={() => setAddVendorOpen(true)} className="shrink-0">
                    <Plus className="mr-2 h-[18px] w-[18px]" />
                    Add Vendor
                  </Button>
                )}
              </div>
            </header>

            {orgScope.mode === 'invalid' && (
              <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
                Could not match the header selection to organizations. Open the organization menu (top right) and pick
                valid organizations, or choose &quot;All organizations&quot;.
              </div>
            )}

            {orgScope.mode !== 'invalid' && loadError && (
              <p className="mb-4 text-sm text-destructive" role="alert">
                {loadError}
              </p>
            )}

            {orgScope.mode !== 'invalid' && (
              <>
                <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="flex items-center gap-6 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/30 hover:shadow-md">
                    <div className="h-[140px] w-[140px] shrink-0">
                      {avgScore != null ? (
                        <ComplianceSecurityGauge score={Math.round(avgScore)} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center rounded-full border border-dashed border-border text-sm text-muted-foreground">
                          N/A
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-medium text-muted-foreground">Overall Security Score</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Average across vendors with an organization profile and score data.
                      </p>
                    </div>
                  </div>
                  <ComplianceKpiSparklineCard
                    value={dashboard?.highRiskVendorsCount ?? 0}
                    label="Critical tier vendors"
                    icon={<AlertTriangle className="h-6 w-6" />}
                    sparklineData={[{ v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }]}
                    accentClass="bg-destructive/10 text-destructive"
                    strokeColor="#ef4444"
                    valueClass="text-destructive"
                  />
                  <ComplianceKpiSparklineCard
                    value={dashboard?.criticalAndHighFindingsCount ?? 0}
                    label="Critical + High findings"
                    icon={<Activity className="h-6 w-6" />}
                    sparklineData={[{ v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }]}
                    accentClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    strokeColor="#f59e0b"
                  />
                  <ComplianceKpiSparklineCard
                    value={dashboard?.totalVendors ?? vendors.length}
                    label="Total vendors"
                    icon={<Users className="h-6 w-6" />}
                    sparklineData={[{ v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }, { v: 0 }]}
                    accentClass="bg-primary/10 text-primary"
                    strokeColor="#6366f1"
                  />
                </div>

                {dashboard?.severityBreakdown && (
                  <div className="mb-6 rounded-xl border border-border bg-card/50 px-4 py-3 text-sm">
                    <span className="font-medium text-foreground">Severity breakdown: </span>
                    <span className="text-muted-foreground">
                      Critical {dashboard.severityBreakdown.critical ?? 0}, High{' '}
                      {dashboard.severityBreakdown.high ?? 0}, Medium {dashboard.severityBreakdown.medium ?? 0}, Low{' '}
                      {dashboard.severityBreakdown.low ?? 0}, Info {dashboard.severityBreakdown.info ?? 0}
                    </span>
                  </div>
                )}

                <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
                  <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 lg:col-span-2">
                    <h3 className="mb-4 text-lg font-semibold text-foreground">Issue type distribution</h3>
                    <ComplianceRiskCategoryChart issueTypeCounts={dashboard?.issueTypeCounts} />
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-6">
                    <h3 className="mb-6 text-lg font-semibold text-foreground">Risk tier breakdown</h3>
                    <ComplianceRiskTierPie riskTierBreakdown={dashboard?.riskTierBreakdown} />
                  </div>
                </div>

                <h3 className="mb-4 text-lg font-semibold text-foreground">Exposure intelligence</h3>
                <div className="mb-8">
                  <ComplianceExposureCards items={exposureItems} />
                </div>

                <div className="rounded-2xl border border-border bg-card p-6">
                  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="text-lg font-semibold text-foreground">All vendors</h3>
                    <Input
                      type="text"
                      placeholder="Search vendors..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="max-w-[300px]"
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Vendor name
                          </th>
                          <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Industry
                          </th>
                          <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Score
                          </th>
                          <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Risk tier
                          </th>
                          <th className="pb-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredVendors.map((v) => {
                          const metricsOrg = vendorMetricsOrg(v)
                          const score = pickOrgScore(metricsOrg)
                          const industryLabel = pickIndustry(metricsOrg)
                          const hasMetrics =
                            metricsOrg != null && (industryLabel !== 'N/A' || score != null)
                          return (
                            <tr key={v.id} className="border-b border-border/50 transition-colors hover:bg-muted/20">
                              <td className="py-4 text-sm font-medium text-foreground">{vendorDisplayName(v)}</td>
                              <td className="py-4 text-sm text-muted-foreground">
                                {hasMetrics ? industryLabel : 'N/A'}
                              </td>
                              <td className="py-4">
                                <span
                                  className={`inline-block min-w-10 rounded-md border px-3 py-1.5 text-center text-sm font-semibold ${scoreBadgeClass(score)}`}
                                >
                                  {!hasMetrics || score == null ? 'N/A' : Math.round(score)}
                                </span>
                              </td>
                              <td className="py-4">
                                <Select
                                  value={v.riskTier}
                                  disabled={tierBusyId === v.id}
                                  onValueChange={(val) => handleTierChange(v.id, val as TprmRiskTier)}
                                >
                                  <SelectTrigger className={`w-[120px] border ${tierSelectClass(v.riskTier)}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Low">Low</SelectItem>
                                    <SelectItem value="Medium">Medium</SelectItem>
                                    <SelectItem value="High">High</SelectItem>
                                    <SelectItem value="Critical">Critical</SelectItem>
                                  </SelectContent>
                                </Select>
                              </td>
                              <td className="py-4">
                                <Button asChild variant="secondary" size="sm">
                                  <Link href={`/cubesight/vendor-risk/${v.id}`}>View</Link>
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                    {!loading && filteredVendors.length === 0 && (
                      <p className="py-8 text-center text-sm text-muted-foreground">No vendors match this search.</p>
                    )}
                  </div>
                </div>
              </>
            )}

            {addVendorTargetOrgId != null && (
              <ComplianceAddVendorModal
                open={addVendorOpen}
                onOpenChange={setAddVendorOpen}
                clientOrganizationId={addVendorTargetOrgId}
                approvedVendorCount={addVendorApprovedCount}
                onSuccess={refreshAfterTprmMutation}
              />
            )}

            <TprmVendorRequestsDialog
              open={requestsOpen}
              onOpenChange={handleVendorRequestsOpenChange}
              clientOrganizationIds={scopeIdsForApi}
              isInternalUser={isInternalUser}
              onChanged={refreshAfterTprmMutation}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
