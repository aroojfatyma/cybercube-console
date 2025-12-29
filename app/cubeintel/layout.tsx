import type React from "react"
import { CubeIntelSidebar } from "@/components/cubeintel-sidebar"
import { CubeIntelTopHeader } from "@/components/cubeintel-top-header"

export default function CubeIntelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <CubeIntelSidebar />
      <div className="ml-72 flex-1 print-reset">
        <CubeIntelTopHeader />
        <main className="space-y-6 p-6">{children}</main>
      </div>
    </div>
  )
}
