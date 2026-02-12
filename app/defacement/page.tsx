"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Eye } from "lucide-react"

export default function DefacementMonitoringPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Defacement Monitoring
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Defacement Monitoring — coming soon.</p>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
