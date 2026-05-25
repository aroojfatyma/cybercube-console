"use client"

import { Skeleton } from "@/components/ui/skeleton"

export function DnsDashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading DNS monitors">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <Skeleton className="h-[280px] rounded-xl lg:col-span-5" />
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1 lg:grid-rows-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[88px] rounded-xl" />
          ))}
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-[320px] w-full rounded-xl" />
      <Skeleton className="h-[400px] w-full rounded-xl" />
    </div>
  )
}
