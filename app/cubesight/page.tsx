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
      <div className="flex-1 w-full min-w-0 md:ml-64">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-4 py-5 pl-12 pr-4 sm:pl-6 sm:pr-6 sm:py-6 md:px-6 md:py-7 lg:px-8 lg:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto xl:max-w-[1600px]">
            {/* Page title */}
            <header className="mb-4 sm:mb-6 lg:mb-8">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Security Dashboard</h1>
              <p className="mt-1 sm:mt-1.5 text-xs text-muted-foreground sm:text-sm">Monitor your attack surface in real-time</p>
            </header>

            {/* Dashboard grid – responsive gaps and stacking */}
            <div className="relative isolate grid grid-cols-12 gap-3 sm:gap-4 md:gap-5 lg:gap-6 xl:gap-8 min-w-0">
              <ConnectionBeams />

              <div className="col-span-12 order-2 lg:order-none lg:col-span-3 min-w-0">
                <RiskScoreCard />
              </div>

              <div className="col-span-12 order-1 lg:order-none lg:col-span-6 lg:row-span-2 min-w-0">
                <NetworkViz />
              </div>

              <div className="col-span-12 order-3 lg:order-none lg:col-span-3 min-w-0">
                <AssetsOverviewCard />
              </div>

              <div className="col-span-12 order-5 lg:order-none lg:col-span-3 lg:col-start-1 min-w-0">
                <RemediationCard />
              </div>

              <div className="col-span-12 order-5 lg:order-none lg:col-span-3 lg:col-start-10 min-w-0">
                <GeoDistributionCard />
              </div>

              <div className="col-span-12 order-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5 lg:gap-6 min-w-0 min-h-[200px] sm:min-h-[240px] lg:min-h-[280px]">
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
