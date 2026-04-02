'use client'

import { AlertTriangle, Shield, Activity, Users } from 'lucide-react'

/** Shown when parent does not pass `items` (no mock counts). */
const DEFAULT_EXPOSURE_ITEMS: ExposureCardItem[] = [
  { count: 0, label: 'Breached Credentials', icon: AlertTriangle, iconClass: 'text-destructive bg-destructive/10' },
  { count: 0, label: 'Infostealer Logs', icon: Shield, iconClass: 'text-amber-600 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-500/10' },
  { count: 0, label: 'Adversary Claims', icon: Activity, iconClass: 'text-blue-600 bg-blue-500/10 dark:text-blue-400 dark:bg-blue-500/10' },
  { count: 0, label: 'News Mentions', icon: Users, iconClass: 'text-[hsl(var(--chart-1))] bg-[hsl(var(--chart-1)/0.1)]' },
]

export type ExposureCardItem = {
  count: string | number
  label: string
  icon: typeof AlertTriangle
  iconClass: string
}

export function ComplianceExposureCards(props?: { items?: ExposureCardItem[] }) {
  const EXPOSURE_ITEMS = props?.items?.length ? props.items : DEFAULT_EXPOSURE_ITEMS

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
