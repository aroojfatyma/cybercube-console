'use client'

interface EvidenceHealthChartProps {
  valid: number
  dueSoon: number
  overdue: number
  expired: number
  loading?: boolean
}

export function TprmEvidenceHealthChart({ valid, dueSoon, overdue, expired, loading }: EvidenceHealthChartProps) {
  const total = valid + dueSoon + overdue + expired

  if (loading) {
    return (
      <div className="flex h-44 items-center justify-center">
        <div className="h-28 w-28 animate-pulse rounded-full border-2 border-muted bg-muted/50" />
      </div>
    )
  }

  const segments = [
    { label: 'Valid', value: valid, color: 'var(--primary)', offset: 0 },
    { label: 'Due Soon', value: dueSoon, color: 'var(--chart-4)', offset: 0 },
    { label: 'Overdue', value: overdue, color: 'var(--destructive)', offset: 0 },
    { label: 'Expired', value: expired, color: 'var(--muted-foreground)', offset: 0 },
  ]

  const circumference = 2 * Math.PI * 42
  let accumulatedOffset = 0
  segments.forEach((segment) => {
    segment.offset = accumulatedOffset
    accumulatedOffset += (segment.value / Math.max(total, 1)) * circumference
  })

  const coveragePercent = total > 0 ? Math.round((valid / total) * 100) : 0

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
      <div className="relative mx-auto flex h-36 w-36 shrink-0 items-center justify-center">
        <svg width={144} height={144} viewBox="0 0 100 100" className="-rotate-90">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="var(--border)"
            strokeWidth="8"
          />
          {segments.map((segment) => {
            const dashArray = (segment.value / Math.max(total, 1)) * circumference
            return dashArray > 0 ? (
              <circle
                key={segment.label}
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={segment.color}
                strokeWidth="8"
                strokeDasharray={`${dashArray} ${circumference - dashArray}`}
                strokeDashoffset={-segment.offset}
                strokeLinecap="round"
              />
            ) : null
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums text-foreground sm:text-2xl">{coveragePercent}%</span>
          <span className="text-xs uppercase tracking-wider text-muted-foreground">Valid</span>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-1">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs text-foreground sm:text-sm">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: segment.color }}
              />
              {segment.label}
            </span>
            <span className="text-xs font-medium tabular-nums text-foreground sm:text-sm">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
