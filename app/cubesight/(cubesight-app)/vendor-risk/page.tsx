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
import { VendorRiskDashboardSkeleton } from '@/components/tprm/vendor-risk-skeletons'
import { Skeleton } from '@/components/ui/skeleton'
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
import { buildCubeSightNumericOrgScope } from '@/lib/cubesight-org-scope'
import { toast } from 'sonner'

const TOAST_ID_VENDOR_RISK_FETCH = 'vendor-risk-fetch'
const TOAST_ID_VENDOR_RISK_BG_FETCH = 'vendor-risk-bg-fetch'
const TOAST_ID_VENDOR_RISK_ORG = 'vendor-risk-org-scope'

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

  /** Same numeric scope as Findings `orgKey` / Assets filters; drives TPRM `clientOrganizationId` on the wire. */
  const { numericIds, isAllOrganizations, selectionUnresolved } = useMemo(
    () => buildCubeSightNumericOrgScope(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )
  const scopeIdsForApi =
    isAllOrganizations || selectionUnresolved ? undefined : numericIds
  const addVendorTargetOrgId =
    !isAllOrganizations && !selectionUnresolved ? numericIds[0] ?? null : null

  const [dashboard, setDashboard] = useState<TprmDashboardResponse | null>(null)
  const [vendors, setVendors] = useState<TprmOrganizationVendor[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [addVendorOpen, setAddVendorOpen] = useState(false)
  const [requestsOpen, setRequestsOpen] = useState(false)
  const [tierBusyId, setTierBusyId] = useState<number | null>(null)

  useEffect(() => {
    document.documentElement.classList.add('asset-stable-scroll')
    return () => {
      document.documentElement.classList.remove('asset-stable-scroll')
    }
  }, [])

  const refreshData = useCallback(
    async (options?: { background?: boolean }) => {
      if (selectionUnresolved) {
        if (!options?.background) {
          setLoading(false)
          toast.error(
            'Could not resolve the selected organizations. Try again after the list loads.',
            { id: TOAST_ID_VENDOR_RISK_ORG },
          )
          setDashboard(null)
          setVendors([])
        }
        return
      }
      const background = options?.background === true
      if (!background) {
        setLoading(true)
      }
      try {
        const [dashRes, venRes] = await Promise.all([
          apiClient.getTprmDashboard(scopeIdsForApi),
          apiClient.getTprmVendors(scopeIdsForApi),
        ])

        if (dashRes.error) {
          if (!background) setDashboard(null)
        } else {
          setDashboard(dashRes.data ?? null)
        }

        if (venRes.error) {
          if (!background) setVendors([])
        } else {
          setVendors(Array.isArray(venRes.data) ? venRes.data : [])
        }

        const errs = [dashRes.error, venRes.error].filter(Boolean) as string[]
        if (errs.length > 0) {
          toast.error(errs.join(' · '), {
            id: background ? TOAST_ID_VENDOR_RISK_BG_FETCH : TOAST_ID_VENDOR_RISK_FETCH,
          })
        } else {
          toast.dismiss(TOAST_ID_VENDOR_RISK_FETCH)
          toast.dismiss(TOAST_ID_VENDOR_RISK_BG_FETCH)
          if (!background) toast.dismiss(TOAST_ID_VENDOR_RISK_ORG)
        }
      } finally {
        if (!background) setLoading(false)
      }
    },
    [selectionUnresolved, isAllOrganizations, scopeIdsForApi],
  )

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  const handleVendorRequestsOpenChange = useCallback(
    (open: boolean) => {
      setRequestsOpen(open)
      if (open && !selectionUnresolved) {
        void refreshData({ background: true })
      }
    },
    [selectionUnresolved, refreshData],
  )

  const refreshAfterTprmMutation = useCallback(() => {
    void refreshData({ background: true })
  }, [refreshData])

  const addVendorApprovedCount = useMemo(() => {
    if (addVendorTargetOrgId == null) return 0
    return vendors.filter((v) => v.clientOrganizationId === addVendorTargetOrgId).length
  }, [vendors, addVendorTargetOrgId])

  /** Fill width when API returns linked-profile coverage; otherwise no fabricated progress. */
  const vendorProfileBarPct = useMemo(() => {
    if (!dashboard || selectionUnresolved) return null
    const total = dashboard.totalVendors
    const without = dashboard.vendorsWithoutOrganizationCount
    if (total <= 0 || typeof without !== 'number' || without < 0) return null
    const linked = Math.max(0, total - without)
    return Math.min(100, (linked / total) * 100)
  }, [dashboard, selectionUnresolved])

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
      toast.error(res.error)
      return
    }
    toast.success('Risk tier updated', { id: 'vendor-risk-tier' })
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
          label: 'Adversary Claims',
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
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-full border border-border bg-card/50 px-5 py-2.5 shadow-sm">
                  {loading ? (
                    <Skeleton className="h-2 w-20 rounded" />
                  ) : (
                    <div
                      className="h-2 w-20 overflow-hidden rounded bg-muted"
                      title={
                        vendorProfileBarPct != null
                          ? 'Share of vendors with a linked organization profile'
                          : undefined
                      }
                    >
                      <div
                        className="h-full rounded bg-primary transition-all"
                        style={{
                          width: vendorProfileBarPct != null ? `${vendorProfileBarPct}%` : '0%',
                        }}
                      />
                    </div>
                  )}
                  {loading ? (
                    <Skeleton className="h-5 w-40 rounded-md" />
                  ) : (
                    <span className="text-sm font-semibold text-foreground">
                      {vendors.length} approved vendor{vendors.length === 1 ? '' : 's'}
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

            {!selectionUnresolved && loading && <VendorRiskDashboardSkeleton />}

            {!selectionUnresolved && !loading && (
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
                    </div>
                  </div>
                  <ComplianceKpiSparklineCard
                    value={dashboard?.highRiskVendorsCount ?? 0}
                    label="Critical tier vendors"
                    icon={<AlertTriangle className="h-6 w-6" />}
                    accentClass="bg-destructive/10 text-destructive"
                    strokeColor="#ef4444"
                    valueClass="text-destructive"
                  />
                  <ComplianceKpiSparklineCard
                    value={dashboard?.criticalAndHighFindingsCount ?? 0}
                    label="Critical + High findings"
                    icon={<Activity className="h-6 w-6" />}
                    accentClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    strokeColor="#f59e0b"
                  />
                  <ComplianceKpiSparklineCard
                    value={dashboard?.totalVendors ?? vendors.length}
                    label="Total vendors"
                    icon={<Users className="h-6 w-6" />}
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

                {dashboard && (
                  <>
                    <h3 className="mb-4 text-lg font-semibold text-foreground">Exposure intelligence</h3>
                    <div className="mb-8">
                      <ComplianceExposureCards items={exposureItems} />
                    </div>
                  </>
                )}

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
                    {filteredVendors.length === 0 && (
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
