import type React from "react"
import { GlobalSettingsSidebar } from "@/components/global-settings-sidebar"
import { GlobalSettingsBreadcrumb } from "@/components/global-settings-breadcrumb"

export default function GlobalSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <GlobalSettingsSidebar />
      <div className="ml-72 flex-1">
        <main className="p-6">
          <GlobalSettingsBreadcrumb />
          <div className="mt-4">{children}</div>
        </main>
      </div>
    </div>
  )
}
