'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/lib/api-client'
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
import { ArrowLeft, Activity, Shield, Users } from 'lucide-react'

// Support both numeric id (from new dashboard) and legacy VEN-xxx
const VENDOR_DB: Record<
  string,
  {
    name: string
    industry: string
    tier: string
    lastScan: string
    score: number
    scoreHistory: { date: string; score: number }[]
    categories: { infra: number; email: number; web: number; vulns: number; rep: number }
    severity: { crit: number; med: number; info: number }
  }
> = {
  '1': { name: 'Acme Corp', industry: 'Finance', tier: 'Low', lastScan: 'Oct 12, 2025', score: 92, scoreHistory: [{ date: 'Aug', score: 88 }, { date: 'Sep', score: 90 }, { date: 'Oct', score: 92 }], categories: { infra: 5, email: 2, web: 0, vulns: 8, rep: 1 }, severity: { crit: 1, med: 4, info: 12 } },
  '2': { name: 'Globex Inc', industry: 'Technology', tier: 'Medium', lastScan: 'Oct 10, 2025', score: 45, scoreHistory: [{ date: 'Aug', score: 60 }, { date: 'Sep', score: 55 }, { date: 'Oct', score: 45 }], categories: { infra: 15, email: 5, web: 10, vulns: 20, rep: 5 }, severity: { crit: 5, med: 10, info: 8 } },
  '3': { name: 'Soylent Corp', industry: 'Manufacturing', tier: 'Critical', lastScan: 'Oct 08, 2025', score: 12, scoreHistory: [{ date: 'Aug', score: 20 }, { date: 'Sep', score: 15 }, { date: 'Oct', score: 12 }], categories: { infra: 25, email: 12, web: 8, vulns: 30, rep: 10 }, severity: { crit: 15, med: 20, info: 5 } },
  '4': { name: 'Umbrella Corp', industry: 'Biotech', tier: 'High', lastScan: 'Oct 15, 2025', score: 25, scoreHistory: [{ date: 'Aug', score: 40 }, { date: 'Sep', score: 30 }, { date: 'Oct', score: 25 }], categories: { infra: 10, email: 8, web: 12, vulns: 25, rep: 8 }, severity: { crit: 8, med: 15, info: 10 } },
  '5': { name: 'Cyberdyne', industry: 'Defense', tier: 'Low', lastScan: 'Oct 11, 2025', score: 88, scoreHistory: [{ date: 'Aug', score: 85 }, { date: 'Sep', score: 86 }, { date: 'Oct', score: 88 }], categories: { infra: 2, email: 1, web: 0, vulns: 5, rep: 0 }, severity: { crit: 0, med: 3, info: 15 } },
  '6': { name: 'Massive Dynamic', industry: 'Technology', tier: 'Low', lastScan: 'Oct 18, 2025', score: 75, scoreHistory: [{ date: 'Aug', score: 70 }, { date: 'Sep', score: 73 }, { date: 'Oct', score: 75 }], categories: { infra: 8, email: 4, web: 2, vulns: 10, rep: 3 }, severity: { crit: 0, med: 5, info: 12 } },
  '7': { name: 'Hooli', industry: 'Software', tier: 'High', lastScan: 'Oct 20, 2025', score: 33, scoreHistory: [{ date: 'Aug', score: 45 }, { date: 'Sep', score: 38 }, { date: 'Oct', score: 33 }], categories: { infra: 12, email: 6, web: 8, vulns: 18, rep: 5 }, severity: { crit: 4, med: 12, info: 8 } },
  '8': { name: 'Vehement', industry: 'Finance', tier: 'Low', lastScan: 'Oct 22, 2025', score: 95, scoreHistory: [{ date: 'Aug', score: 92 }, { date: 'Sep', score: 94 }, { date: 'Oct', score: 95 }], categories: { infra: 1, email: 0, web: 0, vulns: 2, rep: 0 }, severity: { crit: 0, med: 1, info: 18 } },
  'VEN-102': { name: 'Cloud Harbor', industry: 'Cloud Hosting', tier: 'Low', lastScan: '2024-05-12', score: 92, scoreHistory: [{ date: 'Mar', score: 88 }, { date: 'Apr', score: 90 }, { date: 'May', score: 92 }], categories: { infra: 5, email: 2, web: 0, vulns: 8, rep: 1 }, severity: { crit: 0, med: 3, info: 12 } },
  'VEN-204': { name: 'SignalPay', industry: 'Payments', tier: 'Medium', lastScan: '2024-05-04', score: 84, scoreHistory: [{ date: 'Mar', score: 80 }, { date: 'Apr', score: 82 }, { date: 'May', score: 84 }], categories: { infra: 10, email: 5, web: 4, vulns: 12, rep: 3 }, severity: { crit: 1, med: 6, info: 8 } },
  'VEN-318': { name: 'Nimbus HR', industry: 'HR Platform', tier: 'Medium', lastScan: '2024-04-21', score: 76, scoreHistory: [{ date: 'Feb', score: 72 }, { date: 'Mar', score: 74 }, { date: 'Apr', score: 76 }], categories: { infra: 8, email: 6, web: 5, vulns: 14, rep: 4 }, severity: { crit: 0, med: 8, info: 10 } },
  'VEN-410': { name: 'Pulse CRM', industry: 'Customer Data', tier: 'High', lastScan: '2024-04-13', score: 69, scoreHistory: [{ date: 'Feb', score: 72 }, { date: 'Mar', score: 70 }, { date: 'Apr', score: 69 }], categories: { infra: 15, email: 10, web: 8, vulns: 20, rep: 6 }, severity: { crit: 2, med: 10, info: 6 } },
  'VEN-522': { name: 'Logbridge', industry: 'Observability', tier: 'Low', lastScan: '2024-05-18', score: 88, scoreHistory: [{ date: 'Mar', score: 85 }, { date: 'Apr', score: 87 }, { date: 'May', score: 88 }], categories: { infra: 3, email: 2, web: 1, vulns: 6, rep: 1 }, severity: { crit: 0, med: 2, info: 14 } },
}

export default function VendorRiskVendorPage() {
  const params = useParams()
  const id = typeof params.id === 'string' ? params.id : ''
  const vendor = VENDOR_DB[id]
  const [profileUserType, setProfileUserType] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>('/auth/profile').then((res) => {
      if (cancelled || res.error) return
      setProfileUserType((res.data as { userType?: string })?.userType ?? null)
    })
    return () => { cancelled = true }
  }, [])

  const isInternalUser = profileUserType != null && String(profileUserType).toLowerCase() === 'internal'
  const canRescanVendor = isInternalUser

  if (!vendor) {
    return (
      <div className="flex min-h-screen w-full min-w-0">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)]">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <h2 className="text-lg font-semibold text-foreground">Vendor not found</h2>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/cubesight/vendor-risk">Back to Vendor Risk</Link>
              </Button>
            </div>
          </main>
        </div>
      </div>
    )
  }

  const categoryData = [
    { name: 'Infra', val: vendor.categories.infra },
    { name: 'Email', val: vendor.categories.email },
    { name: 'Web', val: vendor.categories.web },
    { name: 'Vulns', val: vendor.categories.vulns },
    { name: 'Rep', val: vendor.categories.rep },
  ]
  // Explicit hex so Recharts SVG renders (CSS vars don't resolve in Recharts)
  const severityData = [
    { name: 'Critical', value: vendor.severity.crit, fill: '#ef4444' },
    { name: 'Medium', value: vendor.severity.med, fill: '#f59e0b' },
    { name: 'Info', value: vendor.severity.info, fill: '#3b82f6' },
  ]
  const CHART_AXIS = '#94a3b8'
  const CHART_GRID = 'rgba(148, 163, 184, 0.15)'
  const TOOLTIP_STYLE = { backgroundColor: '#1e293b', color: '#f1f5f9', borderRadius: '8px', border: '1px solid rgba(148, 163, 184, 0.3)' }
  const tierClass =
    vendor.tier === 'Low'
      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
      : vendor.tier === 'Medium'
        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
        : 'bg-destructive/20 text-destructive'

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {/* Sticky header: Back + actions */}
            <header className="sticky top-0 z-10 -mx-4 mb-8 border-b border-border bg-background/95 px-4 pb-8 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/cubesight/vendor-risk" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" />
                    Back to Vendor Risk
                  </Link>
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">Export Report</Button>
                  {canRescanVendor && (
                    <Button size="sm">Rescan Vendor</Button>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-center gap-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary text-2xl font-bold text-primary-foreground shadow">
                    {vendor.name.charAt(0)}
                  </div>
                  <div>
                    <h1 className="text-2xl font-semibold text-foreground">{vendor.name}</h1>
                    <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{vendor.industry}</span>
                      <span aria-hidden>•</span>
                      <span>Last Scan: {vendor.lastScan}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3">
                  <div className="text-center">
                    <p className="text-3xl font-bold tabular-nums text-foreground">{vendor.score}</p>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Security Score</p>
                  </div>
                  <span className={`rounded px-3 py-1 text-sm font-semibold ${tierClass}`}>
                    Risk Tier: {vendor.tier}
                  </span>
                </div>
              </div>
            </header>

            {/* Row 1: Category bar, Severity pie, Score over time */}
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="mb-4 text-lg font-semibold text-foreground">Issue Category Breakdown</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart layout="vertical" data={categoryData} margin={{ left: 10, right: 10 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={50} tick={{ fill: CHART_AXIS, fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="val" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={15} background={{ fill: 'rgba(139, 92, 246, 0.18)' }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="mb-4 text-lg font-semibold text-foreground">Severity Breakdown</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={severityData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={5} dataKey="value">
                      {severityData.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6 md:col-span-2 lg:col-span-1">
                <h3 className="mb-4 text-lg font-semibold text-foreground">Security Score Over Time</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={vendor.scoreHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
                    <XAxis dataKey="date" tick={{ fill: CHART_AXIS }} />
                    <YAxis domain={[0, 100]} tick={{ fill: CHART_AXIS }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="score" stroke="#22c55e" strokeWidth={3} dot={{ r: 4, fill: '#22c55e' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Row 2: Exposure Intelligence + Feeds */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Exposure Intelligence</h3>
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-4 rounded-lg bg-muted/30 p-3">
                    <Activity className="h-5 w-5 text-destructive" />
                    <span className="text-lg font-bold tabular-nums">2</span>
                    <span className="text-sm text-muted-foreground">Infostealer Logs</span>
                  </div>
                  <div className="flex items-center gap-4 rounded-lg bg-muted/30 p-3">
                    <Users className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-lg font-bold tabular-nums">45</span>
                    <span className="text-sm text-muted-foreground">Employees</span>
                  </div>
                  <div className="flex items-center gap-4 rounded-lg bg-muted/30 p-3">
                    <Shield className="h-5 w-5 text-primary" />
                    <span className="text-lg font-bold tabular-nums">12</span>
                    <span className="text-sm text-muted-foreground">3rd Parties</span>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Latest Adversary Claims</h3>
                <div className="mt-4 space-y-3 border-b border-border pb-3 last:border-0">
                  <p className="text-xs text-muted-foreground">Oct 10</p>
                  <p className="text-sm text-foreground">No recent claims detected on dark web forums.</p>
                  <span className="inline-block rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-600 dark:text-emerald-400">Safe</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Latest News Mentions</h3>
                <div className="mt-4 space-y-3 border-b border-border pb-3 last:border-0">
                  <p className="text-xs text-muted-foreground">Sep 28</p>
                  <p className="text-sm text-foreground">{vendor.name} announces new partnership...</p>
                  <span className="inline-block rounded bg-primary/20 px-2 py-0.5 text-xs font-semibold uppercase text-primary">Neutral</span>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
