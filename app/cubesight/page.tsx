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
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="flex flex-col min-w-0 overflow-x-hidden px-5 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="w-full min-w-0 mx-auto max-w-[1600px]">
            {/* Page title */}
            <header className="mb-6 sm:mb-8">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Security Dashboard</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">Monitor your attack surface in real-time</p>
            </header>

            {/* Dashboard grid */}
            <div className="relative isolate grid grid-cols-12 gap-5 sm:gap-6 xl:gap-8 min-w-0">
              <ConnectionBeams />

              <div className="col-span-12 order-2 lg:order-none lg:col-span-4 min-w-0">
                <RiskScoreCard />
              </div>

              <div className="col-span-12 order-1 lg:order-none lg:col-span-4 lg:row-span-2 min-w-0">
                <NetworkViz />
              </div>

              <div className="col-span-12 order-3 lg:order-none lg:col-span-4 min-w-0">
                <AssetsOverviewCard />
              </div>

              <div className="col-span-12 order-5 lg:order-none lg:col-span-4 lg:col-start-1 min-w-0">
                <RemediationCard />
              </div>

              <div className="col-span-12 order-5 lg:order-none lg:col-span-4 lg:col-start-9 min-w-0">
                <GeoDistributionCard />
              </div>

              <div className="col-span-12 order-4 grid gap-5 sm:gap-6 lg:order-none lg:col-span-12 lg:grid-cols-3 min-w-0 min-h-[280px]">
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
