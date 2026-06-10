"use client"

import { Skeleton } from "@/components/ui/skeleton"

export function UptimeDashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading uptime monitors">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[88px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">
        <Skeleton className="min-h-[520px] rounded-xl" />
        <Skeleton className="min-h-[520px] rounded-xl" />
      </div>
    </div>
  )
}
