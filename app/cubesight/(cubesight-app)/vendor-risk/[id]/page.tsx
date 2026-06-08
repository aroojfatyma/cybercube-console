'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ComplianceSecurityGauge } from '@/components/compliance/security-gauge'
import { apiClient } from '@/lib/api-client'
import type { TprmVendorDetailsResponse } from '@/lib/tprm-types'
import { securityScoreBand, tprmRiskTierBadgeClass } from '@/lib/tprm-vendor-ui'
import { cn } from '@/lib/utils'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts'
import { VendorRiskDetailPageSkeleton } from '@/components/tprm/vendor-risk-skeletons'
import { ArrowLeft, Activity, Shield, Building2, ClipboardList } from 'lucide-react'
import { toast } from 'sonner'

const CHART_AXIS = '#94a3b8'
const CHART_GRID = 'rgba(148, 163, 184, 0.15)'
const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  color: '#f1f5f9',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.3)',
}

const mainClass =
  'flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8'

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className={mainClass}>{children}</main>
      </div>
    </div>
  )
}

export default function VendorRiskVendorPage() {
  const params = useParams()
  const rawId = typeof params.id === 'string' ? params.id : ''
  const vendorRowId = /^\d+$/.test(rawId) ? parseInt(rawId, 10) : NaN

  const [details, setDetails] = useState<TprmVendorDetailsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!Number.isFinite(vendorRowId)) {
      setLoading(false)
      setDetails(null)
      return
    }
    let cancelled = false
    setLoading(true)
    apiClient.getTprmVendorDetails(vendorRowId).then((res) => {
      if (cancelled) return
      setLoading(false)
      if (res.error) {
        setDetails(null)
        toast.error(res.error, { id: 'vendor-detail-load' })
        return
      }
      toast.dismiss('vendor-detail-load')
      setDetails(res.data ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [vendorRowId])

  if (!Number.isFinite(vendorRowId)) {
    return (
      <Shell>
        <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
          <div className="rounded-2xl border border-border/80 bg-card p-8 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">Invalid vendor id</h2>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/cubesight/vendor-risk">Back to Vendor Risk</Link>
            </Button>
          </div>
        </div>
      </Shell>
    )
  }

  if (loading) {
    return (
      <Shell>
        <VendorRiskDetailPageSkeleton />
      </Shell>
    )
  }

  if (!details) {
    return (
      <Shell>
        <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
          <div className="rounded-2xl border border-border/80 bg-card p-8 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">Vendor not found</h2>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/cubesight/vendor-risk">Back to Vendor Risk</Link>
            </Button>
          </div>
        </div>
      </Shell>
    )
  }

  const displayName = details.vendorName ?? details.vendorDomain
  const industryLabel =
    details.industry && details.industry.length > 0 ? details.industry.join(', ') : null

  const issueEntries = Object.entries(details.issueTypeCounts || {})
    .map(([name, val]) => ({ name, val: Number(val) || 0 }))
    .filter((x) => x.val > 0)
    .sort((a, b) => a.val - b.val)

  const severityData = [
    { name: 'Critical', value: details.severityBreakdown?.critical ?? 0, fill: '#ef4444' },
    { name: 'High', value: details.severityBreakdown?.high ?? 0, fill: '#f97316' },
    { name: 'Medium', value: details.severityBreakdown?.medium ?? 0, fill: '#f59e0b' },
    { name: 'Low', value: details.severityBreakdown?.low ?? 0, fill: '#3b82f6' },
    { name: 'Info', value: details.severityBreakdown?.info ?? 0, fill: '#94a3b8' },
  ].filter((d) => d.value > 0)

  const scoreSeries = (details.securityScoreOverTime || []).map((p) => ({
    date: p.date,
    score: p.securityScore,
  }))

  const showDataCharts = details.hasOrganizationProfile
  const roundedScore =
    details.currentSecurityScore != null ? Math.round(details.currentSecurityScore) : null
  const scoreBand = roundedScore != null ? securityScoreBand(roundedScore) : null

  const sb = details.severityBreakdown ?? {}
  const sevCritical = Number(sb.critical) || 0
  const sevHigh = Number(sb.high) || 0
  const sevMedium = Number(sb.medium) || 0
  const sevLow = Number(sb.low) || 0
  const sevInfo = Number(sb.info) || 0
  const totalOpenFindings = sevCritical + sevHigh + sevMedium + sevLow + sevInfo
  const criticalHighFindings = sevCritical + sevHigh
  const activeIssueTypeCategories = Object.entries(details.issueTypeCounts ?? {}).filter(
    ([, n]) => (Number(n) || 0) > 0,
  ).length

  return (
    <Shell>
      <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 text-muted-foreground hover:text-foreground">
            <Link href="/cubesight/vendor-risk" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Vendor Risk
            </Link>
          </Button>
        </div>
        <header className="relative mb-8 overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.07] via-card to-violet-500/[0.06] px-5 py-6 shadow-sm sm:px-8 sm:py-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl"
          />
          <div className="relative">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-stretch lg:justify-between lg:gap-10">
              <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-sm ring-1 ring-primary/20">
                  <span className="text-2xl font-bold tabular-nums">{displayName.charAt(0)}</span>
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {displayName}
                    </h1>
                    <Badge variant="outline" className={cn('font-medium', tprmRiskTierBadgeClass(details.riskTier))}>
                      {details.riskTier}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    {showDataCharts && industryLabel && <span>{industryLabel}</span>}
                    {showDataCharts && industryLabel && <span aria-hidden>·</span>}
                    <span className="font-mono text-xs">{details.vendorDomain}</span>
                  </div>
                </div>
              </div>

              <div className="relative flex w-full shrink-0 flex-col justify-center gap-4 rounded-xl border border-border/60 bg-background/40 p-5 shadow-sm backdrop-blur-sm sm:max-w-md lg:max-w-sm">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(ellipse_70%_50%_at_100%_0%,hsl(var(--primary)/0.08),transparent_55%)]"
                />
                <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
                  <div className="flex h-[132px] w-[132px] shrink-0 items-center justify-center sm:h-[140px] sm:w-[140px]">
                    {roundedScore != null ? (
                      <ComplianceSecurityGauge score={roundedScore} hideCenterValue className="drop-shadow-sm" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border/80 bg-muted/25 text-sm font-medium text-muted-foreground">
                        N/A
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                    {roundedScore != null && scoreBand ? (
                      <>
                        <div className="flex flex-wrap items-end justify-center gap-2 sm:justify-start">
                          <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground sm:text-4xl">
                            {roundedScore}
                            <span className="ml-1 text-lg font-semibold tabular-nums text-muted-foreground sm:text-xl">
                              /100
                            </span>
                          </p>
                          <Badge variant="outline" className={cn('shrink-0 font-medium', scoreBand.badgeClass)}>
                            {scoreBand.label}
                          </Badge>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted/80">
                          <div
                            className={cn(
                              'h-full rounded-full bg-gradient-to-r transition-[width] duration-500',
                              scoreBand.meterClass,
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, roundedScore))}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="text-3xl font-bold tabular-nums text-muted-foreground sm:text-4xl">—</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {!showDataCharts && (
          <p className="mb-8 rounded-xl border border-amber-500/25 bg-amber-500/[0.04] px-4 py-3 text-sm text-muted-foreground">
            No organization profile is linked yet. Risk tier and adversary claims may still appear; other security
            metrics are not available.
          </p>
        )}

        {showDataCharts && (
          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            <Card className="border-border/80 shadow-sm transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-base">Issue type breakdown</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {issueEntries.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart layout="vertical" data={issueEntries} margin={{ left: 10, right: 10 }}>
                      <XAxis type="number" hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={100}
                        tick={{ fill: CHART_AXIS, fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="val" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">No data</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-sm transition-shadow hover:shadow-md">
              <CardHeader>
                <CardTitle className="text-base">Severity breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                {severityData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={severityData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {severityData.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">No findings data</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/80 shadow-sm transition-shadow hover:shadow-md md:col-span-2 lg:col-span-1">
              <CardHeader>
                <CardTitle className="text-base">Security score over time</CardTitle>
              </CardHeader>
              <CardContent>
                {scoreSeries.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={scoreSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
                      <XAxis dataKey="date" tick={{ fill: CHART_AXIS }} />
                      <YAxis domain={[0, 100]} tick={{ fill: CHART_AXIS }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#22c55e"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#22c55e' }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">No score history yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          {showDataCharts && (
            <Card className="border-border/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Exposure intelligence</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-muted/15 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold tabular-nums text-foreground">{details.breachedCredentialsCount}</p>
                    <p className="text-sm text-muted-foreground">Breached credentials</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-muted/15 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold tabular-nums text-foreground">{details.infostealerLogsCount}</p>
                    <p className="text-sm text-muted-foreground">Infostealer logs</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card
            className={cn(
              'border-border/80 shadow-sm',
              showDataCharts ? '' : 'lg:col-span-2',
            )}
          >
            <CardHeader>
              <CardTitle className="text-base">Latest adversary claims</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {details.adversaryClaims && details.adversaryClaims.length > 0 ? (
                details.adversaryClaims.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-border/60 bg-muted/10 px-4 py-3 last:mb-0"
                  >
                    {c.observedAt && <p className="text-xs text-muted-foreground">{c.observedAt}</p>}
                    <p className="text-sm text-foreground">{c.summary}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No adversary claims.</p>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/80 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-muted-foreground" aria-hidden />
                <CardTitle className="text-base">Issue summary</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">
                  {totalOpenFindings}
                </p>
                <p className="text-sm text-muted-foreground">Open findings</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-3 py-2.5">
                <p className="text-lg font-semibold tabular-nums text-foreground">{criticalHighFindings}</p>
                <p className="text-xs text-muted-foreground">Critical + high</p>
              </div>
              <div className="grid grid-cols-5 gap-1.5 text-center sm:gap-2">
                {[
                  { label: 'Crit', value: sevCritical, color: 'text-destructive' },
                  { label: 'High', value: sevHigh, color: 'text-orange-500' },
                  { label: 'Med', value: sevMedium, color: 'text-amber-500' },
                  { label: 'Low', value: sevLow, color: 'text-blue-500' },
                  { label: 'Info', value: sevInfo, color: 'text-slate-400' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="rounded-lg border border-border/50 bg-background/60 px-1 py-1.5 sm:px-2"
                  >
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                      {row.label}
                    </p>
                    <p className={cn('font-mono text-sm font-semibold tabular-nums sm:text-base', row.color)}>
                      {row.value}
                    </p>
                  </div>
                ))}
              </div>
              {showDataCharts ? (
                <p className="text-xs text-muted-foreground">
                  {activeIssueTypeCategories > 0
                    ? `${activeIssueTypeCategories} issue type${activeIssueTypeCategories === 1 ? '' : 's'} with open items`
                    : 'No issues by type in the current view'}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  CubeSight findings require a linked organization profile for this vendor.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Shell>
  )
}
