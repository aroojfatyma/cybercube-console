import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Calendar, ChevronRight, ShieldCheck, Sparkles } from "lucide-react"
import Link from "next/link"

const tprmData = {
  client: "Apex Fintech",
  reviewCadence: "Quarterly",
  vendors: [
    {
      id: "VEN-102",
      name: "Cloud Harbor",
      category: "Cloud Hosting",
      status: "Monitored",
      score: 92,
      lastReview: "2024-05-12",
      owner: "Infrastructure",
      findings: { critical: 0, high: 1, medium: 3 },
    },
    {
      id: "VEN-204",
      name: "SignalPay",
      category: "Payments",
      status: "Monitored",
      score: 84,
      lastReview: "2024-05-04",
      owner: "Finance",
      findings: { critical: 1, high: 2, medium: 4 },
    },
    {
      id: "VEN-318",
      name: "Nimbus HR",
      category: "HR Platform",
      status: "Onboarding",
      score: 76,
      lastReview: "2024-04-21",
      owner: "People Ops",
      findings: { critical: 0, high: 4, medium: 6 },
    },
    {
      id: "VEN-410",
      name: "Pulse CRM",
      category: "Customer Data",
      status: "Monitored",
      score: 69,
      lastReview: "2024-04-13",
      owner: "Revenue",
      findings: { critical: 2, high: 5, medium: 8 },
    },
    {
      id: "VEN-522",
      name: "Logbridge",
      category: "Observability",
      status: "Monitored",
      score: 88,
      lastReview: "2024-05-18",
      owner: "Security",
      findings: { critical: 0, high: 1, medium: 2 },
    },
  ],
}

const getScoreBadge = (score: number) => {
  if (score >= 90) return { label: "Excellent", className: "border-emerald-500/30 text-emerald-600 bg-emerald-500/10" }
  if (score >= 80) return { label: "Strong", className: "border-sky-500/30 text-sky-600 bg-sky-500/10" }
  if (score >= 70) return { label: "Moderate", className: "border-amber-500/30 text-amber-600 bg-amber-500/10" }
  return { label: "High Risk", className: "border-rose-500/30 text-rose-600 bg-rose-500/10" }
}

const formatDate = (value: string) => new Date(value).toLocaleDateString()

export default function TprmPage() {
  const overallScore = Math.round(
    tprmData.vendors.reduce((sum, vendor) => sum + vendor.score, 0) / tprmData.vendors.length,
  )
  const totalCritical = tprmData.vendors.reduce((sum, vendor) => sum + vendor.findings.critical, 0)
  const totalHigh = tprmData.vendors.reduce((sum, vendor) => sum + vendor.findings.high, 0)
  const highRiskVendors = tprmData.vendors.filter((vendor) => vendor.score < 70).length
  const statusCounts = tprmData.vendors.reduce(
    (acc, vendor) => {
      acc[vendor.status] = (acc[vendor.status] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )
  const riskBuckets = tprmData.vendors.reduce(
    (acc, vendor) => {
      if (vendor.score >= 90) acc.excellent += 1
      else if (vendor.score >= 80) acc.strong += 1
      else if (vendor.score >= 70) acc.moderate += 1
      else acc.high += 1
      return acc
    },
    { excellent: 0, strong: 0, moderate: 0, high: 0 },
  )
  const totalFindings = totalCritical + totalHigh + tprmData.vendors.reduce((sum, vendor) => sum + vendor.findings.medium, 0)

  const pieStyle = (stops: string) => ({
    background: `conic-gradient(${stops})`,
  })

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">TPRM</h1>
              <Badge variant="secondary" className="text-sm font-medium">
                Client: {tprmData.client}
              </Badge>
            </div>
            <p className="mt-1 text-muted-foreground">
              Track third-party security posture, prioritize risks, and keep vendor oversight current.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="space-y-2">
                <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ShieldCheck className="h-4 w-4" />
                  Overall Security Score
                </CardTitle>
                <div className="flex items-center justify-between">
                  <div className="text-3xl font-bold">{overallScore}</div>
                  <Badge variant="outline" className={getScoreBadge(overallScore).className}>
                    {getScoreBadge(overallScore).label}
                  </Badge>
                </div>
                <Progress value={overallScore} className="h-2" />
                <p className="text-xs text-muted-foreground">
                  Averaged across {tprmData.vendors.length} monitored vendors.
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-1">
                <CardTitle className="text-sm text-muted-foreground">Critical Findings</CardTitle>
                <div className="text-3xl font-bold">{totalCritical}</div>
                <p className="text-xs text-muted-foreground">High: {totalHigh}</p>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="space-y-2">
                <CardTitle className="text-sm text-muted-foreground">Risk Distribution</CardTitle>
                <div className="flex items-center gap-4">
                  <div
                    className="h-24 w-24 rounded-full"
                    style={pieStyle(
                      `#10b981 ${riskBuckets.excellent * 72}deg, #38bdf8 ${
                        (riskBuckets.excellent + riskBuckets.strong) * 72
                      }deg, #f59e0b ${(riskBuckets.excellent + riskBuckets.strong + riskBuckets.moderate) * 72}deg, #f43f5e 360deg`,
                    )}
                  />
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="text-foreground font-medium">Score bands</p>
                    <p>Excellent: {riskBuckets.excellent}</p>
                    <p>Strong: {riskBuckets.strong}</p>
                    <p>Moderate: {riskBuckets.moderate}</p>
                    <p>High Risk: {riskBuckets.high}</p>
                  </div>
                </div>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-2">
                <CardTitle className="text-sm text-muted-foreground">Findings Mix</CardTitle>
                <div className="flex items-center gap-4">
                  <div
                    className="h-24 w-24 rounded-full"
                    style={pieStyle(
                      `#ef4444 ${(totalCritical / totalFindings) * 360}deg, #f59e0b ${
                        ((totalCritical + totalHigh) / totalFindings) * 360
                      }deg, #22c55e 360deg`,
                    )}
                  />
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="text-foreground font-medium">Total {totalFindings}</p>
                    <p>Critical: {totalCritical}</p>
                    <p>High: {totalHigh}</p>
                    <p>Medium: {totalFindings - totalCritical - totalHigh}</p>
                  </div>
                </div>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="space-y-2">
                <CardTitle className="text-sm text-muted-foreground">Vendor Status</CardTitle>
                <div className="flex items-center gap-4">
                  <div
                    className="h-24 w-24 rounded-full"
                    style={pieStyle(
                      `#0ea5e9 ${(statusCounts.Monitored ?? 0) * 90}deg, #a855f7 ${
                        ((statusCounts.Monitored ?? 0) + (statusCounts.Onboarding ?? 0)) * 90
                      }deg, #e2e8f0 360deg`,
                    )}
                  />
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="text-foreground font-medium">Portfolio</p>
                    <p>Monitored: {statusCounts.Monitored ?? 0}</p>
                    <p>Onboarding: {statusCounts.Onboarding ?? 0}</p>
                    <p>Other: {tprmData.vendors.length - (statusCounts.Monitored ?? 0) - (statusCounts.Onboarding ?? 0)}</p>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  Vendor Portfolio
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Review scores, findings, and ownership for each monitored partner.
                </p>
              </div>
              <Button asChild variant="outline" className="bg-transparent">
                <Link href="/tprm/schedule">Schedule reviews</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {tprmData.vendors.map((vendor) => {
                const scoreBadge = getScoreBadge(vendor.score)
                return (
                  <div key={vendor.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold">{vendor.name}</h3>
                          <Badge variant="secondary">{vendor.category}</Badge>
                          <Badge variant="outline" className={scoreBadge.className}>
                            {scoreBadge.label}
                          </Badge>
                          <Badge variant="outline" className="capitalize">
                            {vendor.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Owner: {vendor.owner} · Vendor ID: {vendor.id}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="bg-transparent">
                          <Link href={`/tprm/${vendor.id}/report`}>View report</Link>
                        </Button>
                        <Button asChild size="sm">
                          <Link href={`/tprm/${vendor.id}/risk-plan`} className="flex items-center">
                            Open risk plan
                            <ChevronRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>

                    <Separator className="my-4" />

                    <div className="grid gap-4 text-sm md:grid-cols-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Security Score</p>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="text-2xl font-semibold">{vendor.score}</div>
                          <Progress value={vendor.score} className="h-2 flex-1" />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Findings</p>
                        <p className="mt-2 text-sm font-medium text-foreground">
                          Critical {vendor.findings.critical} · High {vendor.findings.high} · Medium {vendor.findings.medium}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Last Review</p>
                        <div className="mt-2 flex items-center gap-2 text-sm font-medium">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {formatDate(vendor.lastReview)}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">Cadence: {tprmData.reviewCadence}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
