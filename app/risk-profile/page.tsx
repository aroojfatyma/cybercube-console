"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ExecutiveSnapshot,
  RiskDNAChart,
  SeverityBreakdown,
  CategoryDistribution,
  RiskMatrix,
} from "@/components/risk-profile"
import { useRiskProfileData } from "@/hooks/use-risk-profile-data"

export default function RiskProfilePage() {
  const {
    loading,
    totalIssues,
    criticalCount,
    highestSeverity,
    severityCounts,
    topRisks,
    categoryDistribution,
    riskMatrix,
    postureScore,
  } = useRiskProfileData()

  if (loading) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
          <TopHeader />
          <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6 overflow-auto">
            <div className="grid grid-cols-12 gap-6 h-full pb-6">
              <div className="col-span-12 lg:col-span-3 min-h-[450px]">
                <Skeleton className="h-full w-full rounded-lg" />
              </div>
              <div className="col-span-12 lg:col-span-6 flex flex-col items-center justify-center min-h-[400px]">
                <Skeleton className="h-[300px] w-[300px] rounded-full" />
              </div>
              <div className="col-span-12 lg:col-span-3 flex flex-col gap-6 min-h-[450px]">
                <Skeleton className="h-32 w-full rounded-lg" />
                <Skeleton className="flex-1 w-full rounded-lg" />
              </div>
              <div className="col-span-12 min-h-[280px]">
                <Skeleton className="h-full w-full rounded-lg" />
              </div>
            </div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6 overflow-auto">
          <div className="grid grid-cols-12 gap-6 h-full pb-6">
            {/* Top Row: Executive | Center | Right Split */}
            <div className="col-span-12 lg:col-span-3 min-h-[450px] lg:min-h-0 lg:h-auto">
              <ExecutiveSnapshot
                totalIssues={totalIssues}
                criticalCount={criticalCount}
                highestSeverity={highestSeverity}
                topRisks={topRisks}
              />
            </div>

            <div className="col-span-12 lg:col-span-6 flex flex-col items-center justify-center min-h-[400px]">
              <RiskDNAChart
                criticalCount={criticalCount}
                highCount={severityCounts.high}
                score={postureScore}
                highestSeverity={highestSeverity}
              />
            </div>

            <div className="col-span-12 lg:col-span-3 flex flex-col gap-6 min-h-[450px] lg:min-h-0 lg:h-auto">
              <div className="min-h-[160px] flex-1">
                <SeverityBreakdown counts={severityCounts} />
              </div>
              <div className="flex-1 min-h-0">
                <CategoryDistribution categories={categoryDistribution} />
              </div>
            </div>

            {/* Bottom Row: Matrix */}
            <div className="col-span-12 min-h-[280px] lg:min-h-[300px]">
              <RiskMatrix data={riskMatrix} />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
