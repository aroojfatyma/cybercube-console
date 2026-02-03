'use client'

import { AlertTriangle, Building2 } from 'lucide-react'

interface VendorRiskData {
  critical: number
  high: number
  medium: number
  low: number
}

interface VendorRiskPanelProps {
  data: VendorRiskData
  loading?: boolean
}

const TIERS = [
  { label: 'Critical', valueKey: 'critical' as const, subtext: 'Immediate review', icon: AlertTriangle, dot: 'bg-destructive' },
  { label: 'High', valueKey: 'high' as const, subtext: 'Enhanced monitoring', icon: AlertTriangle, dot: 'bg-orange-500' },
  { label: 'Medium', valueKey: 'medium' as const, subtext: 'Standard', icon: Building2, dot: 'bg-amber-500' },
  { label: 'Low', valueKey: 'low' as const, subtext: 'Acceptable', icon: Building2, dot: 'bg-emerald-500' },
] as const

export function TprmVendorRiskPanel({ data, loading }: VendorRiskPanelProps) {
  const total = data.critical + data.high + data.medium + data.low

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg border border-border bg-muted/30" />
        ))}
      </div>
    )
  }

  if (total === 0) {
    return (
      <div className="flex items-center gap-4 rounded-lg border border-border bg-muted/30 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Building2 className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">No vendors</p>
          <p className="text-xs text-muted-foreground">Add vendors to track risk</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {TIERS.map(({ label, valueKey, subtext, icon: Icon, dot }) => {
        const value = data[valueKey]
        return (
          <div
            key={label}
            className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">{label}</p>
              <p className="text-xs text-muted-foreground">{subtext}</p>
            </div>
            <span className="text-base font-semibold tabular-nums text-foreground sm:text-lg">{value}</span>
          </div>
        )
      })}
    </div>
  )
}
