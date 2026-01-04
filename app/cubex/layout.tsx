import type React from "react"
import { CubeXSidebar } from "@/components/cubex-sidebar"
import { CubeXTopHeader } from "@/components/cubex-top-header"
import { ThreatHubUIProvider } from "@/hooks/use-threat-hub-ui"

export default function CubeXLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThreatHubUIProvider>
      <div className="flex min-h-screen">
        <CubeXSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <CubeXTopHeader />
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </ThreatHubUIProvider>
  )
}
