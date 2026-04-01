'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/lib/api-client'
import type { TprmVendorDetailsResponse } from '@/lib/tprm-types'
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
import { ArrowLeft, Activity, Shield } from 'lucide-react'

const CHART_AXIS = '#94a3b8'
const CHART_GRID = 'rgba(148, 163, 184, 0.15)'
const TOOLTIP_STYLE = {
  backgroundColor: '#1e293b',
  color: '#f1f5f9',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.3)',
}

export default function VendorRiskVendorPage() {
  const params = useParams()
  const rawId = typeof params.id === 'string' ? params.id : ''
  const vendorRowId = /^\d+$/.test(rawId) ? parseInt(rawId, 10) : NaN

  const [details, setDetails] = useState<TprmVendorDetailsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profileUserType, setProfileUserType] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>('/auth/profile').then((res) => {
      if (cancelled || res.error) return
      setProfileUserType((res.data as { userType?: string })?.userType ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!Number.isFinite(vendorRowId)) {
      setLoading(false)
      setDetails(null)
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    apiClient.getTprmVendorDetails(vendorRowId).then((res) => {
      if (cancelled) return
      setLoading(false)
      if (res.error) {
        setError(res.error)
        setDetails(null)
        return
      }
      setDetails(res.data ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [vendorRowId])

  const isInternalUser = profileUserType != null && String(profileUserType).toLowerCase() === 'internal'
  const canRescanVendor = isInternalUser

  if (!Number.isFinite(vendorRowId)) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <h2 className="text-lg font-semibold text-foreground">Invalid vendor id</h2>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/cubesight/vendor-risk">Back to Vendor Risk</Link>
              </Button>
            </div>
          </main>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-6 text-sm text-muted-foreground">Loading vendor…</main>
        </div>
      </div>
    )
  }

  if (error || !details) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <h2 className="text-lg font-semibold text-foreground">Vendor not found</h2>
              {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
              <Button asChild variant="outline" className="mt-4">
                <Link href="/cubesight/vendor-risk">Back to Vendor Risk</Link>
              </Button>
            </div>
          </main>
        </div>
      </div>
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

  const tierClass =
    details.riskTier === 'Low'
      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
      : details.riskTier === 'Medium'
        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
        : details.riskTier === 'High' || details.riskTier === 'Critical'
          ? 'bg-destructive/20 text-destructive'
          : 'bg-muted text-muted-foreground'

  const showDataCharts = details.hasOrganizationProfile

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            <header className="sticky top-0 z-10 -mx-4 mb-8 border-b border-border bg-background/95 px-4 pb-8 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/cubesight/vendor-risk" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" />
                    Back to Vendor Risk
                  </Link>
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" type="button">
                    Export Report
                  </Button>
                  {canRescanVendor && (
                    <Button size="sm" type="button">
                      Rescan Vendor
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-center gap-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary text-2xl font-bold text-primary-foreground shadow">
                    {displayName.charAt(0)}
                  </div>
                  <div>
                    <h1 className="text-2xl font-semibold text-foreground">{displayName}</h1>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {showDataCharts && industryLabel && <span>{industryLabel}</span>}
                      {showDataCharts && industryLabel && <span aria-hidden>•</span>}
                      <span className="font-mono text-xs">{details.vendorDomain}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3">
                  <div className="text-center">
                    <p className="text-3xl font-bold tabular-nums text-foreground">
                      {details.currentSecurityScore != null
                        ? Math.round(details.currentSecurityScore)
                        : 'N/A'}
                    </p>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Security Score</p>
                  </div>
                  <span className={`rounded px-3 py-1 text-sm font-semibold ${tierClass}`}>
                    Risk Tier: {details.riskTier}
                  </span>
                </div>
              </div>
            </header>

            {!showDataCharts && (
              <p className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-muted-foreground">
                No organization profile is linked yet. Risk tier and adversary claims may still appear below;
                other security metrics are not available.
              </p>
            )}

            {showDataCharts && (
              <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="mb-4 text-lg font-semibold text-foreground">Issue type breakdown</h3>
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
                </div>
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="mb-4 text-lg font-semibold text-foreground">Severity breakdown</h3>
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
                </div>
                <div className="rounded-2xl border border-border bg-card p-6 md:col-span-2 lg:col-span-1">
                  <h3 className="mb-4 text-lg font-semibold text-foreground">Security score over time</h3>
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
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No score history yet (daily job).
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {showDataCharts && (
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="text-lg font-semibold text-foreground">Exposure intelligence</h3>
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center gap-4 rounded-lg bg-muted/30 p-3">
                      <Activity className="h-5 w-5 text-destructive" />
                      <span className="text-lg font-bold tabular-nums">{details.breachedCredentialsCount}</span>
                      <span className="text-sm text-muted-foreground">Breached credentials</span>
                    </div>
                    <div className="flex items-center gap-4 rounded-lg bg-muted/30 p-3">
                      <Shield className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      <span className="text-lg font-bold tabular-nums">{details.infostealerLogsCount}</span>
                      <span className="text-sm text-muted-foreground">Infostealer logs</span>
                    </div>
                  </div>
                </div>
              )}
              <div
                className={`rounded-2xl border border-border bg-card p-6 ${showDataCharts ? '' : 'lg:col-span-3'}`}
              >
                <h3 className="text-lg font-semibold text-foreground">Latest adversary claims</h3>
                <div className="mt-4 space-y-3">
                  {details.adversaryClaims && details.adversaryClaims.length > 0 ? (
                    details.adversaryClaims.map((c) => (
                      <div key={c.id} className="border-b border-border pb-3 last:border-0">
                        {c.observedAt && <p className="text-xs text-muted-foreground">{c.observedAt}</p>}
                        <p className="text-sm text-foreground">{c.summary}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No claims returned (CubeIntel integration may be stubbed).
                    </p>
                  )}
                </div>
              </div>
              {showDataCharts && (
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h3 className="text-lg font-semibold text-foreground">Context</h3>
                  <p className="mt-4 text-sm text-muted-foreground">
                    Vendor row #{details.vendorRowId}. Data scope follows TPRM rules: metrics require a linked
                    organization.
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
