import type React from "react"
import { CubeXSidebar } from "@/components/cubex-sidebar"
import { CubeXTopHeader } from "@/components/cubex-top-header"
import { ThreatHubUIProvider } from "@/hooks/use-threat-hub-ui"

export default function CubeXLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThreatHubUIProvider>
      <div className="flex min-h-screen">
        <CubeXSidebar />
        <div className="ml-64 flex-1">
          <CubeXTopHeader />
          <main className="p-6">{children}</main>
        </div>
      </div>
    </ThreatHubUIProvider>
  )
}
