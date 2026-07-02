'use client'

import { Skeleton } from '@/components/ui/skeleton'

/** Main Vendor Risk dashboard while GET /tprm/vendor-dashboard + /tprm/vendors load. */
export function VendorRiskDashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading vendor risk data">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:col-span-5">
          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
              <Skeleton className="h-5 w-48" />
            </div>
          </div>
          <div className="flex flex-col gap-6 px-5 pb-6 pt-6 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
            <Skeleton className="mx-auto h-[156px] w-[156px] shrink-0 rounded-full sm:mx-0 sm:h-[164px] sm:w-[164px]" />
            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-wrap items-end gap-2">
                <Skeleton className="h-12 w-28 sm:h-14 sm:w-32" />
                <Skeleton className="h-6 w-20 rounded-md" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1 lg:grid-rows-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-5 rounded-xl border border-border bg-card p-6 shadow-sm"
            >
              <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full" />
        <Skeleton className="mt-4 h-3 w-full rounded-full" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <div className="border-b border-border/50 bg-muted/15 px-2 pb-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-2 h-4 w-64" />
          </div>
          <Skeleton className="h-[200px] w-full rounded-lg" />
        </div>
        <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="border-b border-border/50 bg-muted/15 px-2 pb-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-2 h-4 w-48" />
          </div>
          <Skeleton className="mx-auto h-[200px] w-[200px] rounded-full" />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-border/70 bg-muted/10 p-4">
              <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="bg-muted/10 px-6 py-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-64" />
            </div>
            <Skeleton className="h-10 w-full max-w-xs rounded-md" />
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="mb-4 flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-20 rounded-full" />
            ))}
          </div>
        </div>
        <div className="px-6 pb-6">
          <div className="overflow-hidden rounded-xl border border-border/70">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    {['Vendor', 'Industry', 'Score', 'Tier', ''].map((label) => (
                      <th key={label || 'a'} className="px-4 py-3 text-left">
                        <Skeleton className="h-3 w-14" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3, 4, 5].map((row) => (
                    <tr key={row} className="border-b border-border/50">
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-4 w-[min(100%,180px)]" />
                        <Skeleton className="mt-1 h-3 w-32" />
                      </td>
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-4 w-24" />
                      </td>
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-8 w-12 rounded-lg" />
                      </td>
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-9 w-[128px] rounded-md" />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Skeleton className="ml-auto h-8 w-16 rounded-md" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Vendor detail page while GET /tprm/vendors/:id/details loads. */
export function VendorRiskDetailPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-full min-w-0 lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
      <div className="mb-4">
        <Skeleton className="h-8 w-44 rounded-md" />
      </div>
      <header className="relative mb-8 overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.07] via-card to-violet-500/[0.06] px-5 py-6 shadow-sm sm:px-8 sm:py-8">
        <div className="relative">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-stretch lg:justify-between lg:gap-10">
            <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
              <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-9 w-[min(100%,280px)]" />
                  <Skeleton className="h-6 w-16 rounded-md" />
                </div>
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
            <div className="w-full rounded-xl border border-border/60 bg-background/40 p-5 shadow-sm backdrop-blur-sm sm:max-w-md lg:max-w-sm">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
                <Skeleton className="h-[132px] w-[132px] shrink-0 rounded-full sm:h-[140px] sm:w-[140px]" />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-end justify-center gap-2 sm:justify-start">
                    <Skeleton className="h-10 w-28" />
                    <Skeleton className="h-6 w-20 rounded-md" />
                  </div>
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div
        className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5"
        aria-busy="true"
        aria-label="Loading vendor details"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-xl border border-border/80 bg-card p-6 shadow-sm">
            <Skeleton className="mb-4 h-5 w-40" />
            <Skeleton className="h-[200px] w-full rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-sm">
          <Skeleton className="mb-4 h-5 w-40" />
          <div className="space-y-3">
            <Skeleton className="h-[4.5rem] w-full rounded-xl" />
            <Skeleton className="h-[4.5rem] w-full rounded-xl" />
          </div>
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-sm lg:col-span-2">
          <Skeleton className="mb-4 h-5 w-48" />
          <div className="space-y-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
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
