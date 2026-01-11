import type React from "react"
import { CubeIntelSidebar } from "@/components/cubeintel-sidebar"
import { CubeIntelTopHeader } from "@/components/cubeintel-top-header"

export default function CubeIntelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <CubeIntelSidebar />
      <div className="md:ml-64 flex-1 w-full print-reset">
        <CubeIntelTopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
