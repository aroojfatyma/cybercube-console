"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ComingSoonCard } from "@/components/coming-soon-card"
import { FileText } from "lucide-react"

export default function ReportingPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <ComingSoonCard title="Reporting" icon={FileText} description="Platform reporting and exports are coming soon." />
        </main>
      </div>
    </div>
  )
}
