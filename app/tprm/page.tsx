'use client'

import { NavSidebar } from '@/components/nav-sidebar'
import { TopHeader } from '@/components/top-header'
import { TprmKpiCard } from '@/components/tprm/kpi-card'
import { TprmSecurityPostureChart } from '@/components/tprm/security-posture-chart'
import { TprmEvidenceHealthChart } from '@/components/tprm/evidence-health-chart'
import { TprmVendorRiskPanel } from '@/components/tprm/vendor-risk-panel'
import { SUPER_DOMAINS, mapDomainStatsToSuperDomains, getAllSuperDomainsWithCounts } from '@/lib/super-domains'
import {
  Shield,
  HelpCircle,
  FileCheck,
  AlertTriangle,
  Building2,
  CheckCircle,
} from 'lucide-react'
import { useMemo } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Calendar, ChevronRight, Sparkles } from 'lucide-react'

const tprmData = {
  client: 'Apex Fintech',
  reviewCadence: 'Quarterly',
  vendors: [
    { id: 'VEN-102', name: 'Cloud Harbor', category: 'Cloud Hosting', status: 'Monitored', score: 92, lastReview: '2024-05-12', owner: 'Infrastructure', findings: { critical: 0, high: 1, medium: 3 } },
    { id: 'VEN-204', name: 'SignalPay', category: 'Payments', status: 'Monitored', score: 84, lastReview: '2024-05-04', owner: 'Finance', findings: { critical: 1, high: 2, medium: 4 } },
    { id: 'VEN-318', name: 'Nimbus HR', category: 'HR Platform', status: 'Onboarding', score: 76, lastReview: '2024-04-21', owner: 'People Ops', findings: { critical: 0, high: 4, medium: 6 } },
    { id: 'VEN-410', name: 'Pulse CRM', category: 'Customer Data', status: 'Monitored', score: 69, lastReview: '2024-04-13', owner: 'Revenue', findings: { critical: 2, high: 5, medium: 8 } },
    { id: 'VEN-522', name: 'Logbridge', category: 'Observability', status: 'Monitored', score: 88, lastReview: '2024-05-18', owner: 'Security', findings: { critical: 0, high: 1, medium: 2 } },
  ],
}

const getScoreBadge = (score: number) => {
  if (score >= 90) return { label: 'Excellent', className: 'border-emerald-500/30 text-emerald-600 bg-emerald-500/10' }
  if (score >= 80) return { label: 'Strong', className: 'border-sky-500/30 text-sky-600 bg-sky-500/10' }
  if (score >= 70) return { label: 'Moderate', className: 'border-amber-500/30 text-amber-600 bg-amber-500/10' }
  return { label: 'High Risk', className: 'border-rose-500/30 text-rose-600 bg-rose-500/10' }
}

const formatDate = (value: string) => new Date(value).toLocaleDateString()

export default function TprmPage() {
  const loading = false

  const {
    totalControls,
    totalQuestions,
    totalVendors,
    totalAssessments,
    evidenceCoverage,
    openGaps,
    auditReadiness,
    superDomainData,
    vendorRiskData,
  } = useMemo(() => {
    const overallScore = Math.round(
      tprmData.vendors.reduce((sum, v) => sum + v.score, 0) / tprmData.vendors.length
    )
    const totalCritical = tprmData.vendors.reduce((sum, v) => sum + v.findings.critical, 0)
    const totalHigh = tprmData.vendors.reduce((sum, v) => sum + v.findings.high, 0)
    const highRiskVendors = tprmData.vendors.filter((v) => v.score < 70).length
    const totalVendors = tprmData.vendors.length
    const totalAssessments = totalVendors
    const totalControls = 120
    const totalQuestions = 380
    const evidenceCoverage = totalControls > 0 ? Math.round((totalQuestions / totalControls) * 15) : 0
    const openGaps = Math.max(0, totalControls - Math.round(totalControls * 0.7))
    const auditReadiness = overallScore

    const byDomain = SUPER_DOMAINS.map((sd, i) => ({
      domain: sd.shortName,
      count: 12 + i * 8 + Math.floor(Math.random() * 10),
    }))
    const mapped = mapDomainStatsToSuperDomains(byDomain)
    const allDomains = getAllSuperDomainsWithCounts()
    const countByShortName = Object.fromEntries(mapped.map((d) => [d.shortName, d.count]))
    allDomains.forEach((d) => {
      d.count = countByShortName[d.shortName] ?? 0
    })
    const superDomainData = allDomains.map((d) => ({
      name: d.name,
      shortName: d.shortName,
      implemented: Math.round(d.count * 0.7),
      missingEvidence: Math.round(d.count * 0.2),
      gaps: Math.round(d.count * 0.1),
      color: d.color,
    }))

    const vendorRiskData = {
      critical: tprmData.vendors.filter((v) => v.score < 60).length,
      high: tprmData.vendors.filter((v) => v.score >= 60 && v.score < 70).length,
      medium: tprmData.vendors.filter((v) => v.score >= 70 && v.score < 85).length,
      low: tprmData.vendors.filter((v) => v.score >= 85).length,
    }

    return {
      totalControls,
      totalQuestions,
      totalVendors,
      totalAssessments,
      evidenceCoverage: Math.min(evidenceCoverage, 100),
      openGaps,
      auditReadiness,
      superDomainData,
      vendorRiskData,
    }
  }, [])

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            <header className="mb-2 sm:mb-4 md:mb-5 lg:mb-6 xl:mb-8 min-w-0 border-b border-border pb-6">
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-base font-semibold tracking-tight text-foreground sm:text-lg md:text-xl lg:text-2xl">
                  Security Posture Dashboard
                </h1>
                <Badge variant="secondary" className="text-xs font-medium">
                  {tprmData.client}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                Third-Party Risk Management Overview
              </p>
            </header>

            <div className="relative isolate grid grid-cols-12 gap-2.5 sm:gap-3 md:gap-3 lg:gap-4 xl:gap-5 2xl:gap-6 min-w-0">
              {/* KPI Cards Row – 1 col mobile, 2 sm, 3 md, 6 xl consistent with cubesight */}
              <div className="col-span-12 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 min-w-0">
                <TprmKpiCard
                  title="Controls"
                  value={totalControls}
                  subtitle="SCF Framework"
                  icon={<Shield className="h-6 w-6" />}
                  accentColor="var(--chart-1)"
                  loading={loading}
                />
                <TprmKpiCard
                  title="Questions"
                  value={totalQuestions}
                  subtitle="Assessment Objectives"
                  icon={<HelpCircle className="h-6 w-6" />}
                  accentColor="var(--chart-2)"
                  loading={loading}
                />
                <TprmKpiCard
                  title="Evidence"
                  value={`${evidenceCoverage}%`}
                  subtitle="Coverage"
                  trend={evidenceCoverage > 50 ? 'up' : 'down'}
                  trendValue={evidenceCoverage > 50 ? '+5% this month' : 'Needs attention'}
                  icon={<FileCheck className="h-6 w-6" />}
                  accentColor="var(--chart-3)"
                  loading={loading}
                />
                <TprmKpiCard
                  title="Open Gaps"
                  value={openGaps}
                  subtitle="Require action"
                  trend={openGaps > 50 ? 'down' : 'up'}
                  trendValue={openGaps > 50 ? 'Critical' : 'Improving'}
                  icon={<AlertTriangle className="h-6 w-6" />}
                  accentColor="var(--destructive)"
                  loading={loading}
                />
                <TprmKpiCard
                  title="Vendors"
                  value={totalVendors}
                  subtitle="Third Parties"
                  icon={<Building2 className="h-6 w-6" />}
                  accentColor="var(--chart-4)"
                  loading={loading}
                />
                <TprmKpiCard
                  title="Audit Ready"
                  value={`${Math.round(auditReadiness)}%`}
                  subtitle="Compliance Score"
                  trend={auditReadiness >= 70 ? 'up' : 'neutral'}
                  trendValue={auditReadiness >= 70 ? 'On track' : 'In progress'}
                  icon={<CheckCircle className="h-6 w-6" />}
                  accentColor="var(--chart-5)"
                  loading={loading}
                />
              </div>

              {/* Main Content Grid – single column mobile/tablet, 3 col desktop */}
              <div className="col-span-12 grid grid-cols-1 gap-2.5 sm:gap-3 md:gap-4 lg:grid-cols-3 lg:gap-4 min-w-0">
                <div className="rounded-lg border border-border bg-card p-3 sm:p-4 md:p-5 lg:col-span-2 min-w-0 overflow-hidden">
                  <h2 className="text-sm font-semibold text-foreground sm:text-base">
                    Security Posture by Domain
                  </h2>
                  <p className="mt-0.5 sm:mt-1 text-xs text-muted-foreground">
                    Control implementation across 6 super-domains
                  </p>
                  <div className="mt-3 sm:mt-4 md:mt-5">
                    <TprmSecurityPostureChart data={superDomainData} loading={loading} />
                  </div>
                </div>

                <div className="space-y-2.5 sm:space-y-3 md:space-y-4 min-w-0">
                  <div className="rounded-lg border border-border bg-card p-3 sm:p-4 md:p-5 min-w-0 overflow-hidden">
                    <h2 className="text-sm font-semibold text-foreground sm:text-base">
                      Evidence Health
                    </h2>
                    <div className="mt-3 sm:mt-4">
                      <TprmEvidenceHealthChart
                      valid={Math.round(totalQuestions * 0.6)}
                      dueSoon={Math.round(totalQuestions * 0.2)}
                      overdue={Math.round(totalQuestions * 0.15)}
                      expired={Math.round(totalQuestions * 0.05)}
                      loading={loading}
                    />
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-3 sm:p-4 md:p-5 min-w-0 overflow-hidden">
                    <h2 className="text-sm font-semibold text-foreground sm:text-base">
                      Vendor Risk Exposure
                    </h2>
                    <div className="mt-3 sm:mt-4">
                      <TprmVendorRiskPanel data={vendorRiskData} loading={loading} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Control Distribution – 2 col mobile up to 6 col desktop */}
              <div className="col-span-12 rounded-lg border border-border bg-card p-3 sm:p-4 md:p-5 min-w-0 overflow-hidden">
                <h2 className="text-sm font-semibold text-foreground sm:text-base">
                  Control Distribution
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  By super-domain
                </p>
                <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-2 sm:gap-3 sm:grid-cols-3 md:grid-cols-6 min-w-0">
                  {superDomainData.map((domain) => {
                    const total = domain.implemented + domain.missingEvidence + domain.gaps
                    return (
                      <div
                        key={domain.name}
                        className="flex flex-col rounded-lg border border-border bg-muted/20 p-2.5 sm:p-3 min-w-0"
                      >
                        <span
                          className="mb-1.5 sm:mb-2 inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: domain.color }}
                        />
                        <span className="text-base sm:text-lg md:text-xl font-semibold tabular-nums text-foreground">{total}</span>
                        <span className="mt-0.5 text-xs text-muted-foreground truncate">{domain.shortName}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Vendor Portfolio – stacked on mobile, full actions on desktop */}
              <Card className="col-span-12 min-w-0 overflow-hidden">
                <CardHeader className="border-b border-border p-3 sm:p-4 md:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
                    <div className="min-w-0">
                      <CardTitle className="text-sm font-semibold sm:text-base">
                        Vendor Portfolio
                      </CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Review scores, findings, and ownership for each monitored partner.
                      </p>
                    </div>
                    <Button asChild variant="outline" size="sm" className="shrink-0 w-full sm:w-auto">
                      <Link href="/tprm/schedule">Schedule reviews</Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 sm:space-y-4 p-3 sm:p-4 md:p-6">
                  {tprmData.vendors.map((vendor) => {
                    const scoreBadge = getScoreBadge(vendor.score)
                    return (
                      <div key={vendor.id} className="rounded-lg border border-border bg-muted/10 p-3 sm:p-4 min-w-0 overflow-hidden">
                        <div className="flex flex-col gap-3 sm:gap-4">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <h3 className="text-sm font-semibold text-foreground sm:text-base truncate">{vendor.name}</h3>
                                <Badge variant="secondary" className="text-xs shrink-0">{vendor.category}</Badge>
                                <Badge variant="outline" className={scoreBadge.className}>
                                  {scoreBadge.label}
                                </Badge>
                                <Badge variant="outline" className="capitalize">
                                  {vendor.status}
                                </Badge>
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm truncate">
                                Owner: {vendor.owner} · {vendor.id}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none bg-transparent min-w-0">
                                <Link href={`/tprm/${vendor.id}/report`} className="truncate">View report</Link>
                              </Button>
                              <Button asChild size="sm" className="flex-1 sm:flex-none min-w-0">
                                <Link href={`/tprm/${vendor.id}/risk-plan`} className="flex items-center justify-center truncate">
                                  Risk plan
                                  <ChevronRight className="ml-1.5 h-4 w-4 shrink-0" />
                                </Link>
                              </Button>
                            </div>
                          </div>
                          <Separator className="border-border" />
                          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 text-xs sm:text-sm min-w-0">
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">Security Score</p>
                              <div className="mt-1.5 font-semibold tabular-nums text-foreground text-base sm:text-lg md:text-xl">{vendor.score}</div>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">Findings</p>
                              <p className="mt-1.5 font-medium text-foreground wrap-break-word">
                                Critical {vendor.findings.critical} · High {vendor.findings.high} · Medium {vendor.findings.medium}
                              </p>
                            </div>
                            <div className="min-w-0 min-[480px]:col-span-2 sm:col-span-1">
                              <p className="text-xs text-muted-foreground">Last Review</p>
                              <div className="mt-1.5 flex items-center gap-2 font-medium text-foreground">
                                <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
                                {formatDate(vendor.lastReview)}
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">Cadence: {tprmData.reviewCadence}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
