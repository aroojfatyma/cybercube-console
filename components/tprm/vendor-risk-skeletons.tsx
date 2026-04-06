'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft } from 'lucide-react'

/** Main Vendor Risk dashboard while GET /tprm/dashboard + /tprm/vendors load. */
export function VendorRiskDashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading vendor risk data">
      <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-6 rounded-2xl border border-border bg-card p-6">
          <Skeleton className="h-[140px] w-[140px] shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-center gap-5 rounded-2xl border border-border bg-card p-6"
          >
            <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="mt-2 h-12 w-full" />
            </div>
          </div>
        ))}
      </div>

      <Skeleton className="h-14 w-full rounded-xl" />

      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-[200px] w-full rounded-lg" />
        </div>
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mx-auto h-[200px] w-[200px] rounded-full" />
        </div>
      </div>

      <div>
        <Skeleton className="mb-4 h-6 w-44" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-10 w-full max-w-[300px] rounded-md" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                {['Vendor', 'Industry', 'Score', 'Tier', 'Action'].map((label) => (
                  <th key={label} className="pb-3 text-left">
                    <Skeleton className="h-3 w-16" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <tr key={row} className="border-b border-border/50">
                  <td className="py-4">
                    <Skeleton className="h-4 w-[min(100%,180px)]" />
                  </td>
                  <td className="py-4">
                    <Skeleton className="h-4 w-24" />
                  </td>
                  <td className="py-4">
                    <Skeleton className="h-9 w-14 rounded-md" />
                  </td>
                  <td className="py-4">
                    <Skeleton className="h-10 w-[120px] rounded-md" />
                  </td>
                  <td className="py-4">
                    <Skeleton className="h-9 w-16 rounded-md" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

/** Vendor detail page while GET /tprm/vendors/:id/details loads. */
export function VendorRiskDetailPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
      <header className="sticky top-0 z-10 -mx-4 mb-8 border-b border-border bg-background/95 px-4 pb-8 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Button asChild variant="ghost" size="sm">
            <Link href="/cubesight/vendor-risk" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              Back to Vendor Risk
            </Link>
          </Button>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-5">
            <Skeleton className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-[min(100%,280px)]" />
              <Skeleton className="h-4 w-56" />
            </div>
          </div>
          <div className="flex flex-col items-end gap-3">
            <Skeleton className="h-10 w-16" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-36 rounded-md" />
          </div>
        </div>
      </header>

      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading vendor details">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-6">
            <Skeleton className="mb-4 h-6 w-40" />
            <Skeleton className="h-[200px] w-full rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6">
          <Skeleton className="mb-4 h-5 w-40" />
          <div className="space-y-3">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-2">
          <Skeleton className="mb-4 h-5 w-48" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[90%]" />
            <Skeleton className="h-4 w-[75%]" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function VendorRequestsTableSkeleton({ showClientColumn }: { showClientColumn: boolean }) {
  const colCount = showClientColumn ? 6 : 4
  return (
    <div
      className="overflow-x-auto rounded-md border border-border"
      aria-busy="true"
      aria-label="Loading vendor requests"
    >
      <table className="w-full min-w-[800px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            {showClientColumn && (
              <th className="px-3 py-2 text-left">
                <Skeleton className="h-3 w-20" />
              </th>
            )}
            <th className="px-3 py-2 text-left">
              <Skeleton className="h-3 w-14" />
            </th>
            <th className="px-3 py-2 text-left">
              <Skeleton className="h-3 w-20" />
            </th>
            <th className="px-3 py-2 text-left">
              <Skeleton className="h-3 w-12" />
            </th>
            <th className="px-3 py-2 text-left">
              <Skeleton className="h-3 w-28" />
            </th>
            {showClientColumn && (
              <th className="px-3 py-2 text-left">
                <Skeleton className="h-3 w-16" />
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3, 4].map((row) => (
            <tr key={row} className="border-b border-border/60">
              {Array.from({ length: colCount }).map((_, c) => (
                <td key={c} className="px-3 py-3">
                  <Skeleton className="h-4 w-full max-w-[140px]" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
