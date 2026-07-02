"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { ComingSoonCard } from "@/components/coming-soon-card"
import { ShieldAlert } from "lucide-react"

/** Full-page placeholder until TPRM is ready to ship (matches other CubeSight “coming soon” screens). */
export function TprmModulePlaceholder() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex min-h-0 flex-1 flex-col w-full">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <ComingSoonCard
            title="Third-party risk management"
            icon={ShieldAlert}
            badgeText="In progress"
            description="This module is still in progress. It will go live when implementation is complete."
          />
        </main>
      </div>
    </div>
  )
}
