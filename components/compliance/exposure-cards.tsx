'use client'

import type { LucideIcon } from 'lucide-react'

export type ExposureCardItem = {
  count: string | number
  label: string
  icon: LucideIcon
  iconClass: string
}

export function ComplianceExposureCards(props?: { items?: ExposureCardItem[] | null }) {
  if (props?.items == null) {
    return null
  }
  if (props.items.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">No exposure metrics for this view.</p>
    )
  }

  const EXPOSURE_ITEMS = props.items

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {EXPOSURE_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <div
            key={item.label}
            className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/20"
          >
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.iconClass}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold tabular-nums text-foreground">{item.count}</p>
              <p className="text-sm text-muted-foreground">{item.label}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
