"use client"

import type React from "react"
import { GlobalSettingsSidebar } from "@/components/global-settings-sidebar"
import { GlobalSettingsBreadcrumb } from "@/components/global-settings-breadcrumb"
import { ClientActiveSubscriptionBar } from "@/components/global-settings/client-active-subscription-bar"

export default function GlobalSettingsClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen overflow-x-hidden">
      <GlobalSettingsSidebar />
      <div className="global-settings-content md:ml-72 flex-1 w-full min-w-0">
        <main className="p-3 sm:p-4 md:p-5 lg:p-6 overflow-x-hidden">
          <GlobalSettingsBreadcrumb />
          <div className="mt-3 sm:mt-4 min-w-0 space-y-3 sm:space-y-4">
            <ClientActiveSubscriptionBar />
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
