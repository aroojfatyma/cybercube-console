"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ComingSoonCard } from "@/components/coming-soon-card"
import { Globe2 } from "lucide-react"

export default function DNSMonitoringPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <ComingSoonCard title="DNS Monitoring" icon={Globe2} />
        </main>
      </div>
    </div>
  )
}
