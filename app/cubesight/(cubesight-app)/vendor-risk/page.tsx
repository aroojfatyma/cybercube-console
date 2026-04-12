'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Plus,
  Eye,
  AlertTriangle,
  Activity,
  Users,
  Shield,
  ShieldCheck,
  Search,
  Building2,
  BarChart3,
  PieChart as PieChartIcon,
  Radio,
  ChevronRight,
  Link2,
} from 'lucide-react'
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
import { securityScoreBand } from '@/lib/tprm-vendor-ui'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

const TOAST_ID_VENDOR_RISK_FETCH = 'vendor-risk-fetch'
const TOAST_ID_VENDOR_RISK_BG_FETCH = 'vendor-risk-bg-fetch'
const TOAST_ID_VENDOR_RISK_ORG = 'vendor-risk-org-scope'

const TIER_OPTIONS: Array<{ id: 'all' | TprmRiskTier; label: string }> = [
  { id: 'all', label: 'All tiers' },
  { id: 'Critical', label: 'Critical' },
  { id: 'High', label: 'High' },
  { id: 'Medium', label: 'Medium' },
  { id: 'Low', label: 'Low' },
]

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

function vendorMetricsOrg(row: TprmOrganizationVendor): TprmVendorMetricsOrg {
  return row.vendorOrganization ?? row.clientOrganization ?? null
}

function vendorDisplayName(row: TprmOrganizationVendor): string {
  const n = row.vendorOrganization?.brandName
  if (typeof n === 'string' && n.trim()) return n.trim()
  return row.vendorDomain
}

function scoreBadgeClass(score: number | null) {
  if (score == null) return 'bg-muted/80 text-muted-foreground border-border/80'
  if (score > 80) return 'bg-emerald-500/15 text-emerald-700 border-emerald-500/25 dark:text-emerald-400'
  if (score > 50) return 'bg-amber-500/15 text-amber-800 border-amber-500/25 dark:text-amber-400'
  return 'bg-destructive/15 text-destructive border-destructive/25'
}

function portfolioSecurityBand(score: number): {
  label: string
  meterClass: string
  badgeClass: string
} {
  if (score >= 80) {
    return {
      label: 'Strong',
      meterClass: 'from-emerald-500 via-emerald-400 to-teal-600',
      badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
    }
  }
  if (score >= 60) {
    return {
      label: 'Moderate',
      meterClass: 'from-amber-400 via-amber-500 to-orange-500',
      badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-300',
    }
  }
  if (score >= 40) {
    return {
      label: 'Weak',
      meterClass: 'from-orange-500 to-red-600',
      badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-800 dark:text-orange-300',
    }
  }
  return {
    label: 'Critical',
    meterClass: 'from-red-600 to-destructive',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  }
}

function tierSelectClass(tier: TprmRiskTier) {
  switch (tier) {
    case 'Low':
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400'
    case 'Medium':
      return 'bg-amber-500/10 text-amber-800 border-amber-500/20 dark:text-amber-400'
    case 'High':
      return 'bg-destructive/10 text-destructive border-destructive/20'
    case 'Critical':
      return 'bg-destructive/15 text-destructive border-destructive/30'
    default:
      return ''
  }
}

export default function VendorRiskPage() {
  const { selectedOrganizations: selectedOrgIds } = useCubeSightUI()
  const { organizations, selectedOrganization } = useOrganizations()
  const { isInternalUser, isClientUser } = useCurrentUserProfile()

  const { numericIds, isAllOrganizations, selectionUnresolved } = useMemo(
    () => buildCubeSightNumericOrgScope(selectedOrgIds, organizations),
    [selectedOrgIds, organizations],
  )
  const scopeIdsForApi =
    isAllOrganizations || selectionUnresolved ? undefined : numericIds

  // Same rules as Add asset (`assets/new`): All orgs → full list; multiple selected → those orgs only; single → no picker.
  const isAllSelectedForAddVendor =
    selectedOrgIds.length === 0 && organizations.length > 0
  const organizationsForVendorModal = useMemo(() => {
    if (selectionUnresolved) return []
    if (isAllSelectedForAddVendor) return organizations
    if (selectedOrgIds.length > 0) {
      return organizations.filter((org) => {
        const n = org.numericId ?? Number(org.id)
        return Number.isFinite(n) && selectedOrgIds.includes(n)
      })
    }
    if (selectedOrganization) return [selectedOrganization]
    return []
  }, [
    organizations,
    selectedOrgIds,
    selectedOrganization,
    isAllSelectedForAddVendor,
    selectionUnresolved,
  ])
  const shouldShowVendorOrgPicker =
    !selectionUnresolved &&
    (isAllSelectedForAddVendor || organizationsForVendorModal.length > 1)
  const addVendorSingleOrgNumericId = useMemo(() => {
    if (selectionUnresolved || shouldShowVendorOrgPicker) return null
    if (organizationsForVendorModal.length !== 1) return null
    const o = organizationsForVendorModal[0]
    const n = o.numericId ?? Number(o.id)
    return Number.isFinite(n) && n >= 1 ? n : null
  }, [selectionUnresolved, shouldShowVendorOrgPicker, organizationsForVendorModal])
  const addVendorInitialOrgNumericId = useMemo(() => {
    if (selectionUnresolved || organizationsForVendorModal.length === 0) return null
    const resolveNumeric = (org: (typeof organizations)[number]) => {
      const n = org.numericId ?? Number(org.id)
      return Number.isFinite(n) && n >= 1 ? n : null
    }
    if (organizationsForVendorModal.length === 1) {
      return resolveNumeric(organizationsForVendorModal[0])
    }
    if (selectedOrgIds.length > 0) {
      for (const sid of selectedOrgIds) {
        const org = organizationsForVendorModal.find((o) => (o.numericId ?? Number(o.id)) === sid)
        const n = org ? resolveNumeric(org) : null
        if (n != null) return n
      }
    }
    return resolveNumeric(organizationsForVendorModal[0])
  }, [selectionUnresolved, organizationsForVendorModal, selectedOrgIds])

  const [dashboard, setDashboard] = useState<TprmDashboardResponse | null>(null)
  const [vendors, setVendors] = useState<TprmOrganizationVendor[]>([])
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState<'all' | TprmRiskTier>('all')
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
    [selectionUnresolved, scopeIdsForApi],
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
    if (shouldShowVendorOrgPicker || addVendorSingleOrgNumericId == null) return 0
    return vendors.filter((v) => v.clientOrganizationId === addVendorSingleOrgNumericId).length
  }, [vendors, shouldShowVendorOrgPicker, addVendorSingleOrgNumericId])

  const vendorProfileBarPct = useMemo(() => {
    if (!dashboard || selectionUnresolved) return null
    const total = dashboard.totalVendors
    const without = dashboard.vendorsWithoutOrganizationCount
    if (total <= 0 || typeof without !== 'number' || without < 0) return null
    const linked = Math.max(0, total - without)
    return Math.min(100, (linked / total) * 100)
  }, [dashboard, selectionUnresolved])

  const filteredVendors = useMemo(() => {
    let list = vendors
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((v) => {
        const name = vendorDisplayName(v).toLowerCase()
        const dom = v.vendorDomain.toLowerCase()
        const ind = pickIndustry(vendorMetricsOrg(v)).toLowerCase()
        return name.includes(q) || dom.includes(q) || ind.includes(q)
      })
    }
    if (tierFilter !== 'all') {
      list = list.filter((v) => v.riskTier === tierFilter)
    }
    return list
  }, [vendors, search, tierFilter])

  const severitySegments = useMemo(() => {
    if (!dashboard?.severityBreakdown) return null
    const s = dashboard.severityBreakdown
    const entries = [
      { key: 'critical', label: 'Critical', count: s.critical ?? 0, color: 'bg-red-500', bar: 'bg-red-500' },
      { key: 'high', label: 'High', count: s.high ?? 0, color: 'bg-orange-500', bar: 'bg-orange-500' },
      { key: 'medium', label: 'Medium', count: s.medium ?? 0, color: 'bg-amber-500', bar: 'bg-amber-500' },
      { key: 'low', label: 'Low', count: s.low ?? 0, color: 'bg-blue-500', bar: 'bg-blue-500' },
      { key: 'info', label: 'Info', count: s.info ?? 0, color: 'bg-slate-400', bar: 'bg-slate-400' },
    ]
    const sum = entries.reduce((a, e) => a + e.count, 0)
    return { entries, sum }
  }, [dashboard])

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
  const portfolioRoundedScore = avgScore != null ? Math.round(avgScore) : null
  const portfolioBand =
    portfolioRoundedScore != null ? securityScoreBand(portfolioRoundedScore) : null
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
  const canOpenAddVendor =
    showAddVendor && !selectionUnresolved && addVendorInitialOrgNumericId != null
  const scopeBadgeLabel = selectionUnresolved
    ? 'Organization scope loading…'
    : isAllOrganizations
      ? 'All accessible organizations'
      : numericIds.length === 1
        ? 'Single organization'
        : `${numericIds.length} organizations`

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            <header className="relative mb-8 overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.07] via-card to-violet-500/[0.06] px-5 py-6 shadow-sm sm:px-8 sm:py-8">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl" />
              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-sm ring-1 ring-primary/20">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      Third-party risk management
                    </h1>
                    <Badge variant="secondary" className="font-medium">
                      TPRM
                    </Badge>
                  </div>
                  <p className="max-w-2xl text-pretty text-sm text-muted-foreground sm:text-base">
                    Monitor third-party security posture, findings exposure, and tier assignments across your approved
                    vendor portfolio.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Badge variant="outline" className="font-normal text-muted-foreground">
                      {scopeBadgeLabel}
                    </Badge>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {loading ? (
                        <Skeleton className="h-2 w-24 rounded-full" />
                      ) : (
                        <div
                          className="flex h-2 w-24 overflow-hidden rounded-full bg-muted"
                          title={
                            vendorProfileBarPct != null
                              ? 'Share of vendors with a linked organization profile'
                              : undefined
                          }
                        >
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-500"
                            style={{
                              width: vendorProfileBarPct != null ? `${vendorProfileBarPct}%` : '0%',
                            }}
                          />
                        </div>
                      )}
                      {loading ? (
                        <Skeleton className="h-4 w-36" />
                      ) : (
                        <span className="flex items-center gap-1.5 text-xs sm:text-sm">
                          <Link2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <span className="font-medium text-foreground">
                            {vendors.length} approved vendor{vendors.length === 1 ? '' : 's'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2 bg-background/80 shadow-sm backdrop-blur-sm"
                    title="Review vendor requests"
                    onClick={() => handleVendorRequestsOpenChange(true)}
                  >
                    <Eye className="h-4 w-4" />
                    Requests
                  </Button>
                  {canOpenAddVendor && (
                    <Button type="button" size="sm" className="gap-2 shadow-sm" onClick={() => setAddVendorOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Add vendor
                    </Button>
                  )}
                </div>
              </div>
            </header>

            {selectionUnresolved && (
              <Card className="border-dashed">
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Resolve organization selection to load vendor risk data.
                </CardContent>
              </Card>
            )}

            {!selectionUnresolved && loading && <VendorRiskDashboardSkeleton />}

            {!selectionUnresolved && !loading && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
                  <Card className="relative overflow-hidden border-border/80 shadow-sm transition-shadow hover:shadow-md lg:col-span-5">
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_100%_0%,hsl(var(--primary)/0.11),transparent_52%),linear-gradient(145deg,hsl(var(--primary)/0.07),transparent_42%,hsl(var(--chart-2,142_76%_36%)/0.06))]"
                    />
                    <div
                      aria-hidden
                      className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-primary/[0.08] blur-3xl"
                    />
                    <CardHeader className="relative flex flex-row items-center gap-3 pb-4 pt-5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
                        <ShieldCheck className="h-5 w-5" aria-hidden />
                      </div>
                      <CardTitle className="text-lg font-semibold tracking-tight">
                        Portfolio security score
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="relative flex flex-col gap-6 px-5 pb-6 pt-6 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
                      <div className="mx-auto flex h-[156px] w-[156px] shrink-0 items-center justify-center sm:mx-0 sm:h-[164px] sm:w-[164px]">
                        {portfolioRoundedScore != null ? (
                          <ComplianceSecurityGauge
                            score={portfolioRoundedScore}
                            hideCenterValue
                            className="drop-shadow-sm"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border/80 bg-muted/25 text-sm font-medium text-muted-foreground">
                            N/A
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-4">
                        {portfolioRoundedScore != null && portfolioBand ? (
                          <>
                            <div className="flex flex-wrap items-end gap-2 sm:gap-3">
                              <p className="text-4xl font-bold tabular-nums tracking-tight text-foreground sm:text-5xl">
                                {portfolioRoundedScore}
                                <span className="ml-1 text-xl font-semibold tabular-nums text-muted-foreground sm:text-2xl">
                                  /100
                                </span>
                              </p>
                              <Badge
                                variant="outline"
                                className={cn('shrink-0 font-medium', portfolioBand.badgeClass)}
                              >
                                {portfolioBand.label}
                              </Badge>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted/80">
                              <div
                                className={cn(
                                  'h-full rounded-full bg-gradient-to-r transition-[width] duration-500',
                                  portfolioBand.meterClass,
                                )}
                                style={{
                                  width: `${Math.min(100, Math.max(0, portfolioRoundedScore))}%`,
                                }}
                              />
                            </div>
                          </>
                        ) : (
                          <p className="text-4xl font-bold tabular-nums text-muted-foreground sm:text-5xl">
                            —
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1 lg:grid-rows-3">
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
                      label="Critical + high findings"
                      icon={<Activity className="h-6 w-6" />}
                      accentClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      strokeColor="#f59e0b"
                    />
                    <ComplianceKpiSparklineCard
                      value={dashboard?.totalVendors ?? vendors.length}
                      label="Total approved vendors"
                      icon={<Users className="h-6 w-6" />}
                      accentClass="bg-primary/10 text-primary"
                      strokeColor="#6366f1"
                    />
                  </div>
                </div>

                {severitySegments && severitySegments.sum > 0 && (
                  <Card className="border-border/80 shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <Radio className="h-4 w-4 text-muted-foreground" />
                        <CardTitle className="text-base">Finding severity mix</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                        {severitySegments.entries.map((e) =>
                          e.count > 0 ? (
                            <div
                              key={e.key}
                              className={cn(e.bar, 'min-w-0 transition-all')}
                              style={{ width: `${(e.count / severitySegments.sum) * 100}%` }}
                              title={`${e.label}: ${e.count}`}
                            />
                          ) : null,
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {severitySegments.entries.map((e) => (
                          <div
                            key={e.key}
                            className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-sm"
                          >
                            <div className="flex items-center gap-2">
                              <span className={cn('h-2 w-2 shrink-0 rounded-full', e.color)} />
                              <span className="text-muted-foreground">{e.label}</span>
                            </div>
                            <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{e.count}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  <Card className="border-border/80 shadow-sm lg:col-span-2">
                    <CardHeader className="bg-muted/15">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-primary" />
                        <CardTitle className="text-lg">Issue types</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <ComplianceRiskCategoryChart issueTypeCounts={dashboard?.issueTypeCounts} />
                    </CardContent>
                  </Card>
                  <Card className="border-border/80 shadow-sm">
                    <CardHeader className="bg-muted/15">
                      <div className="flex items-center gap-2">
                        <PieChartIcon className="h-4 w-4 text-primary" />
                        <CardTitle className="text-lg">Risk tiers</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <ComplianceRiskTierPie riskTierBreakdown={dashboard?.riskTierBreakdown} />
                    </CardContent>
                  </Card>
                </div>

                {dashboard && (
                  <Card className="border-border/80 shadow-sm">
                    <CardHeader>
                      <CardTitle className="text-lg">Exposure intelligence</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ComplianceExposureCards items={exposureItems} />
                    </CardContent>
                  </Card>
                )}

                <Card className="border-border/80 shadow-sm">
                  <CardHeader className="flex flex-col gap-4 bg-muted/10 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
                    <div>
                      <CardTitle className="text-lg">Vendor directory</CardTitle>
                    </div>
                    <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          type="search"
                          placeholder="Search vendors"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="h-10 border-border/80 bg-background pl-9 shadow-sm"
                        />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-5">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by risk tier">
                      {TIER_OPTIONS.map((opt) => (
                        <Button
                          key={opt.id}
                          type="button"
                          size="sm"
                          variant={tierFilter === opt.id ? 'default' : 'outline'}
                          className={cn(
                            'h-8 rounded-full px-3 text-xs font-medium shadow-none',
                            tierFilter === opt.id && 'shadow-sm',
                          )}
                          onClick={() => setTierFilter(opt.id)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border/70">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/50 text-left">
                              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Vendor
                              </th>
                              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Industry
                              </th>
                              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Score
                              </th>
                              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Tier
                              </th>
                              <th
                                className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                                aria-label="Actions"
                              />
                            </tr>
                          </thead>
                          <tbody>
                            {filteredVendors.map((v) => {
                              const metricsOrg = vendorMetricsOrg(v)
                              const score = pickOrgScore(metricsOrg)
                              const industryLabel = pickIndustry(metricsOrg)
                              const hasMetrics =
                                metricsOrg != null && (industryLabel !== 'N/A' || score != null)
                              const displayName = vendorDisplayName(v)
                              return (
                                <tr
                                  key={v.id}
                                  className="border-b border-border/50 transition-colors last:border-0 hover:bg-muted/30"
                                >
                                  <td className="px-4 py-3.5">
                                    <span className="font-medium text-foreground">
                                      {displayName}
                                      {displayName !== v.vendorDomain && (
                                        <span className="font-normal text-muted-foreground">
                                          {' '}
                                          <span className="font-mono text-xs">{v.vendorDomain}</span>
                                        </span>
                                      )}
                                    </span>
                                  </td>
                                  <td className="max-w-[200px] px-4 py-3.5 text-muted-foreground">
                                    <span className="line-clamp-2">{hasMetrics ? industryLabel : 'N/A'}</span>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <span
                                      className={cn(
                                        'inline-flex min-w-[2.75rem] items-center justify-center rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums',
                                        scoreBadgeClass(score),
                                      )}
                                    >
                                      {!hasMetrics || score == null ? 'N/A' : Math.round(score)}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <Select
                                      value={v.riskTier}
                                      disabled={tierBusyId === v.id}
                                      onValueChange={(val) => handleTierChange(v.id, val as TprmRiskTier)}
                                    >
                                      <SelectTrigger
                                        className={cn(
                                          'h-9 w-[128px] border text-xs font-medium',
                                          tierSelectClass(v.riskTier),
                                        )}
                                      >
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
                                  <td className="px-4 py-3.5 text-right">
                                    <Button asChild variant="ghost" size="sm" className="gap-1 font-medium text-primary">
                                      <Link href={`/cubesight/vendor-risk/${v.id}`}>
                                        View
                                        <ChevronRight className="h-4 w-4" />
                                      </Link>
                                    </Button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {filteredVendors.length === 0 && (
                      <p className="py-10 text-center text-sm text-muted-foreground">
                        No vendors match your search or tier filter.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {addVendorInitialOrgNumericId != null && (
              <ComplianceAddVendorModal
                open={addVendorOpen}
                onOpenChange={setAddVendorOpen}
                clientOrganizationId={addVendorInitialOrgNumericId}
                showOrganizationPicker={shouldShowVendorOrgPicker}
                organizationPickerOptions={organizationsForVendorModal}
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
