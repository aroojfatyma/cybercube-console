"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ConnectionBeams } from "@/components/dashboard/connection-beams"
import { NetworkViz } from "@/components/dashboard/network-viz"
import { RiskScoreCard } from "@/components/dashboard/risk-score-card"
import { RemediationCard } from "@/components/dashboard/remediation-card"
import { AssetsOverviewCard } from "@/components/dashboard/assets-overview-card"
import { GeoDistributionCard } from "@/components/dashboard/geo-distribution-card"
import { VulnerabilityCard } from "@/components/dashboard/vulnerability-card"
import { LatestAssetsCard } from "@/components/dashboard/latest-assets-card"
import { LatestIssuesCard } from "@/components/dashboard/latest-issues-card"

export default function CubesightDashboardPage() {
  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-4 pl-11 pr-3 sm:px-5 sm:pl-6 sm:pr-5 sm:py-5 md:px-5 md:py-6 lg:px-6 lg:py-7 xl:px-8 xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {/* Page title */}
            <header className="mb-3 sm:mb-5 md:mb-6 lg:mb-8 min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl md:text-2xl">Security Dashboard</h1>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Monitor your attack surface in real-time</p>
            </header>

            {/* Dashboard grid – responsive: 1 col mobile, 2 col md (laptop), 3 col lg+ (3-6-3) */}
            <div className="relative isolate grid grid-cols-12 gap-3 sm:gap-4 md:gap-4 lg:gap-5 xl:gap-6 2xl:gap-8 min-w-0">
              <ConnectionBeams />

              <div className="col-span-12 order-2 md:col-span-6 md:order-2 lg:order-1 lg:col-span-3 min-w-0">
                <RiskScoreCard />
              </div>

              <div className="col-span-12 order-1 md:col-span-6 md:order-1 lg:order-2 lg:col-span-6 lg:row-span-2 min-w-0">
                <NetworkViz />
              </div>

              <div className="col-span-12 order-3 md:col-span-6 md:order-3 lg:order-3 lg:col-span-3 min-w-0">
                <AssetsOverviewCard />
              </div>

              <div className="col-span-12 order-4 md:col-span-6 md:order-4 lg:order-4 lg:col-span-3 lg:col-start-1 min-w-0">
                <RemediationCard />
              </div>

              <div className="col-span-12 order-5 md:col-span-6 md:order-5 lg:order-5 lg:col-span-3 lg:col-start-10 min-w-0">
                <GeoDistributionCard />
              </div>

              <div className="col-span-12 order-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-4 lg:gap-5 min-w-0 min-h-[180px] sm:min-h-[200px] md:min-h-[220px] lg:min-h-[260px] xl:min-h-[280px]">
                <VulnerabilityCard />
                <LatestAssetsCard />
                <LatestIssuesCard />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
