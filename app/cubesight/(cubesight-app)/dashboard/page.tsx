"use client"

import { useCallback, useEffect, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ConnectionBeams } from "@/components/dashboard/connection-beams"
import { NetworkViz } from "@/components/dashboard/network-viz"
import { KeyMetricsCard } from "@/components/dashboard/key-metrics-card"
import { RemediationCard } from "@/components/dashboard/remediation-card"
import { AssetsOverviewCard } from "@/components/dashboard/assets-overview-card"
import { IssueTrendCard } from "@/components/dashboard/issue-trend-card"
import { IssueTypeBreakdownCard } from "@/components/dashboard/issue-type-breakdown-card"
import { LatestAssetsCard } from "@/components/dashboard/latest-assets-card"
import { LatestIssuesCard } from "@/components/dashboard/latest-issues-card"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Calendar, CheckCircle2, Database, Loader2, Rocket, Sparkles } from "lucide-react"
import type { CubeSightDateFilterMode } from "@/lib/cubesight-timeline"

const DATE_FILTER_LABELS: Record<CubeSightDateFilterMode, string> = {
  last24: "Last 24 hours",
  last7: "Last 7 days",
  last30: "Last 30 days",
  last90: "Last 90 days",
  last365: "Last year",
  custom: "Custom range",
}

type DashboardAiSummaryResponse = {
  summary?: string
}

function renderAiSummary(summary: string) {
  return summary.split("\n").map((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) return null
    if (trimmed.startsWith("-") || trimmed.startsWith("•")) {
      return (
        <div key={index} className="flex items-start gap-2 my-1.5">
          <span className="mt-2 inline-block h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="text-sm text-foreground/90 leading-relaxed">{trimmed.replace(/^[-•]\s*/, "")}</span>
        </div>
      )
    }
    return (
      <p key={index} className="text-sm text-foreground/90 leading-relaxed my-1.5">
        {trimmed}
      </p>
    )
  })
}

export default function CubesightDashboardPage() {
  const [mounted, setMounted] = useState(false)
  const [isAISummaryOpen, setIsAISummaryOpen] = useState(false)
  const [aiSummary, setAiSummary] = useState("")
  const [isAiSummaryLoading, setIsAiSummaryLoading] = useState(false)
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null)
  const [currentStep, setCurrentStep] = useState(0)
  const {
    dateFilterMode,
    setDateFilterMode,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
  } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const { data, loading: assetsLoading, filters } = useDashboardData()
  const assetCounts = data.assetCounts

  const selectedOrganizationLabel = (() => {
    if (!filters.orgKey) return null
    const selectedOrgIds = filters.orgKey.split(",").map((value) => value.trim()).filter(Boolean)
    if (selectedOrgIds.length !== 1) return null
    const selectedId = selectedOrgIds[0]
    const org = organizations.find((item) => item.id === selectedId)
    return org?.name ?? null
  })()

  const loadingSteps = [
    { icon: Database, text: "Analyzing dashboard data...", color: "text-blue-400" },
    { icon: Rocket, text: "Processing with AI...", color: "text-yellow-400" },
    { icon: Sparkles, text: "Generating summary...", color: "text-purple-400" },
    { icon: CheckCircle2, text: "Finalizing...", color: "text-green-400" },
  ]

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const generateAISummary = useCallback(async () => {
    if (!mounted || !isAISummaryOpen) return
    setIsAiSummaryLoading(true)
    setAiSummaryError(null)
    setCurrentStep(0)
    try {
      const token =
        typeof window !== "undefined"
          ? window.localStorage.getItem("cybercube_token") || window.localStorage.getItem("cyber_cube_auth_token")
          : null
      const params = new URLSearchParams({
        startDate: filters.startDate,
        endDate: filters.endDate,
      })
      if (filters.orgKey) {
        params.set("org_id", filters.orgKey)
      }

      setCurrentStep(0)
      await new Promise((resolve) => setTimeout(resolve, 350))
      setCurrentStep(1)
      await new Promise((resolve) => setTimeout(resolve, 250))

      const response = await fetch(`/api/cubesight/dashboard/ai-summary?${params.toString()}`, {
        method: "GET",
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      })
      setCurrentStep(2)
      await new Promise((resolve) => setTimeout(resolve, 200))
      const payload = (await response.json().catch(() => ({}))) as DashboardAiSummaryResponse & { error?: string }
      if (!response.ok) {
        throw new Error(payload.error || "Failed to fetch AI summary")
      }
      setAiSummary(typeof payload.summary === "string" ? payload.summary : "")
      setCurrentStep(3)
      await new Promise((resolve) => setTimeout(resolve, 250))
    } catch (error) {
      setAiSummary("")
      setAiSummaryError(error instanceof Error ? error.message : "Failed to fetch AI summary")
    } finally {
      setIsAiSummaryLoading(false)
      setCurrentStep(0)
    }
  }, [filters.endDate, filters.orgKey, filters.startDate, isAISummaryOpen, mounted])

  useEffect(() => {
    if (!isAISummaryOpen) return
    void generateAISummary()
  }, [generateAISummary, isAISummaryOpen])

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {/* Page title */}
            <header className="mb-2 sm:mb-4 md:mb-5 lg:mb-6 xl:mb-8 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-bold text-balance">Dashboard</h1>
                  <Badge variant="secondary">External Attack Surface Management</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={dateFilterMode}
                    onValueChange={(value) => setDateFilterMode(value as CubeSightDateFilterMode)}
                  >
                    <SelectTrigger className="h-9 min-w-[160px] bg-transparent">
                      <Calendar className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Select date range">
                        {DATE_FILTER_LABELS[dateFilterMode]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="last24">Last 24 hours</SelectItem>
                      <SelectItem value="last7">Last 7 days</SelectItem>
                      <SelectItem value="last30">Last 30 days</SelectItem>
                      <SelectItem value="last90">Last 90 days</SelectItem>
                      <SelectItem value="last365">Last year</SelectItem>
                      <SelectItem value="custom">Custom range</SelectItem>
                    </SelectContent>
                  </Select>
                  {dateFilterMode === "custom" && (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">From</span>
                      </div>
                      <Input
                        type="date"
                        value={customStartDate}
                        onChange={(event) => setCustomStartDate(event.target.value)}
                        className="h-9 w-[160px]"
                        placeholder="From"
                      />
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">To</span>
                      </div>
                      <Input
                        type="date"
                        value={customEndDate}
                        onChange={(event) => setCustomEndDate(event.target.value)}
                        className="h-9 w-[160px]"
                        placeholder="To"
                      />
                    </div>
                  )}
                  <Button
                    type="button"
                    variant={isAISummaryOpen ? "secondary" : "outline"}
                    className="h-9"
                    onClick={() => setIsAISummaryOpen(true)}
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    AI Summary
                  </Button>
                </div>
              </div>
              <p className="mt-1 text-muted-foreground">Monitor your attack surface in real-time</p>
            </header>

            {/* Dashboard grid – responsive: 1 col mobile, 2 col md (laptop), 3 col lg+ (3-6-3); card cells use z-10 so they stay above ConnectionBeams (z-0) and remain clickable */}
            <div className="relative isolate grid grid-cols-12 gap-2.5 sm:gap-3 md:gap-3 lg:gap-4 xl:gap-5 2xl:gap-6 min-w-0">
              <ConnectionBeams />

              <div className="relative z-10 col-span-12 order-2 md:col-span-6 md:order-2 lg:order-1 lg:col-span-3 min-w-0">
                <KeyMetricsCard totalAssets={assetCounts?.total ?? 0} assetsLoading={assetsLoading} />
              </div>

              <div className="relative z-10 col-span-12 order-1 md:col-span-6 md:order-1 lg:order-2 lg:col-span-6 lg:row-span-2 min-w-0">
                <NetworkViz />
              </div>

              <div className="relative z-10 col-span-12 order-3 md:col-span-6 md:order-3 lg:order-3 lg:col-span-3 min-w-0">
                <AssetsOverviewCard counts={assetCounts} loading={assetsLoading} />
              </div>

              <div className="relative z-10 col-span-12 order-4 md:col-span-6 md:order-4 lg:order-4 lg:col-span-3 lg:col-start-1 min-w-0">
                <RemediationCard />
              </div>

              <div className="relative z-10 col-span-12 order-5 md:col-span-6 md:order-5 lg:order-5 lg:col-span-3 lg:col-start-10 min-w-0">
                <IssueTrendCard />
              </div>

              <div className="relative z-10 col-span-12 order-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 md:gap-3 lg:gap-4 min-w-0 min-h-[160px] sm:min-h-[180px] md:min-h-[200px] lg:min-h-[220px] xl:min-h-[260px]">
                <div className="relative min-w-0">
                  <IssueTypeBreakdownCard />
                </div>
                <div className="relative min-w-0">
                  <LatestAssetsCard counts={assetCounts} loading={assetsLoading} />
                </div>
                <div className="relative min-w-0">
                  <LatestIssuesCard />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      <Dialog
        open={isAISummaryOpen}
        onOpenChange={(open) => {
          if (!isAiSummaryLoading) {
            setIsAISummaryOpen(open)
          }
        }}
      >
        <DialogContent className="max-w-5xl w-[95vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-primary" />
              AI Summary
            </DialogTitle>
            <DialogDescription>
              {isAiSummaryLoading
                ? "Generating your external attack surface summary..."
                : "External Attack Surface Summary generated by AI"}
            </DialogDescription>
          </DialogHeader>

          {isAiSummaryLoading ? (
            <div className="py-6 space-y-6">
              <div className="flex justify-center">
                <div className="relative">
                  <Loader2 className="h-16 w-16 animate-spin text-primary" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-8 w-8 rounded-full bg-primary/20 animate-pulse" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {loadingSteps.map((step, index) => {
                  const StepIcon = step.icon
                  const isActive = index === currentStep
                  const isCompleted = index < currentStep
                  return (
                    <div
                      key={index}
                      className={`flex items-center gap-4 p-3 rounded-lg transition-all duration-500 ${
                        isActive
                          ? "bg-primary/10 border border-primary/30 scale-105"
                          : isCompleted
                          ? "bg-emerald-500/10 border border-emerald-500/20 opacity-70"
                          : "bg-muted/30 border border-border opacity-40"
                      }`}
                    >
                      <div
                        className={`flex-shrink-0 ${
                          isActive ? "animate-pulse" : isCompleted ? "text-emerald-500" : "text-muted-foreground"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <StepIcon className={`h-5 w-5 ${isActive ? step.color : "text-muted-foreground"}`} />
                        )}
                      </div>
                      <span
                        className={`text-sm font-medium flex-1 ${
                          isActive ? "text-foreground" : isCompleted ? "text-emerald-500" : "text-muted-foreground"
                        }`}
                      >
                        {step.text}
                      </span>
                      {isActive && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    </div>
                  )
                })}
              </div>

              {selectedOrganizationLabel && (
                <div className="text-center space-y-1 pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground">Generating summary for</p>
                  <p className="text-sm font-semibold text-foreground">{selectedOrganizationLabel}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <div className="bg-muted/30 p-6 rounded-lg border border-border">
                {aiSummaryError ? (
                  <p className="text-sm text-destructive">{aiSummaryError}</p>
                ) : aiSummary ? (
                  <div className="text-foreground/90 leading-relaxed">{renderAiSummary(aiSummary)}</div>
                ) : (
                  <p className="text-muted-foreground">No summary available</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
