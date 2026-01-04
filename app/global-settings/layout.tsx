import type React from "react"
import { GlobalSettingsSidebar } from "@/components/global-settings-sidebar"
import { GlobalSettingsBreadcrumb } from "@/components/global-settings-breadcrumb"

export default function GlobalSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <GlobalSettingsSidebar />
      <div className="md:ml-72 flex-1 w-full">
        <main className="p-4 sm:p-6">
          <GlobalSettingsBreadcrumb />
          <div className="mt-4">{children}</div>
        </main>
      </div>
    </div>
  )
}
