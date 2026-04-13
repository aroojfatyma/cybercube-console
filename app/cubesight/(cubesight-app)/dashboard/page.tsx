"use client"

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
import { Badge } from "@/components/ui/badge"

export default function CubesightDashboardPage() {
  const { data, loading: assetsLoading } = useDashboardData()
  const assetCounts = data.assetCounts

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {/* Page title */}
            <header className="mb-2 sm:mb-4 md:mb-5 lg:mb-6 xl:mb-8 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold text-balance">Dashboard</h1>
                <Badge variant="secondary">External Attack Surface Management</Badge>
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
    </div>
  )
}
