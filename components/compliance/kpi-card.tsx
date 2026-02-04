'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  title: string
  value: number | string
  subtitle?: string
  trend?: 'up' | 'down' | 'neutral'
  trendValue?: string
  icon: React.ReactNode
  accentColor?: string
  loading?: boolean
}

export function ComplianceKpiCard({
  title,
  value,
  subtitle,
  trend,
  trendValue,
  icon,
  accentColor,
  loading = false,
}: KpiCardProps) {
  const [displayValue, setDisplayValue] = useState(0)
  const numericValue = typeof value === 'number' ? value : parseInt(String(value), 10) || 0

  useEffect(() => {
    if (loading || typeof value !== 'number') {
      setDisplayValue(numericValue)
      return
    }
    const duration = 1000
    const steps = 30
    const increment = numericValue / steps
    let current = 0
    const timer = setInterval(() => {
      current += increment
      if (current >= numericValue) {
        setDisplayValue(numericValue)
        clearInterval(timer)
      } else {
        setDisplayValue(Math.floor(current))
      }
    }, duration / steps)
    return () => clearInterval(timer)
  }, [numericValue, loading, value])

  const trendUp = trend === 'up'
  const trendDown = trend === 'down'

  const accent = accentColor || 'var(--primary)'

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-lg border border-border bg-card min-w-0 overflow-hidden',
        'p-3 sm:p-4 transition-colors hover:bg-muted/20'
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground truncate sm:text-sm">
            {title}
          </p>
          <p className="mt-1 sm:mt-1.5 text-base font-semibold tabular-nums text-foreground sm:text-lg md:text-xl xl:text-2xl wrap-break-word">
            {loading ? (
              <span className="inline-block h-8 w-16 animate-pulse rounded bg-muted" />
            ) : typeof value === 'string' ? (
              value
            ) : (
              displayValue.toLocaleString()
            )}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
            {trend != null && trendValue && (
              <span
                className={cn(
                  'text-xs font-medium',
                  trendUp && 'text-emerald-600 dark:text-emerald-400',
                  trendDown && 'text-destructive',
                  !trendUp && !trendDown && 'text-muted-foreground'
                )}
              >
                {trendUp && '↑ '}
                {trendDown && '↓ '}
                {trendValue}
              </span>
            )}
          </div>
        </div>
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:h-10 sm:w-10 [&>svg]:h-4 [&>svg]:w-4 sm:[&>svg]:h-5 sm:[&>svg]:w-5"
          style={accentColor ? { backgroundColor: `${accent}15`, color: accent } : undefined}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}
