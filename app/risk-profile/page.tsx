"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import {
  ExecutiveSnapshot,
  RiskDNAChart,
  SeverityBreakdown,
  CategoryDistribution,
  RiskMatrix,
} from "@/components/risk-profile"

export default function RiskProfilePage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6 overflow-auto">
          <div className="grid grid-cols-12 gap-6 h-full pb-6">
            {/* Top Row: Executive | Center | Right Split */}
            <div className="col-span-12 lg:col-span-3 min-h-[450px] lg:min-h-0 lg:h-auto">
              <ExecutiveSnapshot />
            </div>

            <div className="col-span-12 lg:col-span-6 flex flex-col items-center justify-center min-h-[400px]">
              <RiskDNAChart />
            </div>

            <div className="col-span-12 lg:col-span-3 flex flex-col gap-6 min-h-[450px] lg:min-h-0 lg:h-auto">
              <div className="min-h-[160px] flex-1">
                <SeverityBreakdown />
              </div>
              <div className="flex-1 min-h-0">
                <CategoryDistribution />
              </div>
            </div>

            {/* Bottom Row: Matrix */}
            <div className="col-span-12 min-h-[280px] lg:min-h-[300px]">
              <RiskMatrix />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
