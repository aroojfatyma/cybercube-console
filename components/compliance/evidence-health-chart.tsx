'use client'

interface EvidenceHealthChartProps {
  valid: number
  dueSoon: number
  overdue: number
  expired: number
  loading?: boolean
}

export function ComplianceEvidenceHealthChart({ valid, dueSoon, overdue, expired, loading }: EvidenceHealthChartProps) {
  const total = valid + dueSoon + overdue + expired

  if (loading) {
    return (
      <div className="flex h-36 sm:h-40 md:h-44 items-center justify-center min-w-0">
        <div className="h-24 w-24 sm:h-28 sm:w-28 animate-pulse rounded-full border-2 border-muted bg-muted/50 shrink-0" />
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
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 md:gap-8 min-w-0">
      <div className="relative mx-auto flex h-28 w-28 shrink-0 items-center justify-center sm:h-32 sm:w-32 md:h-36 md:w-36">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90 min-h-28 sm:min-h-32 md:min-h-36">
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
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-lg font-semibold tabular-nums text-foreground sm:text-xl md:text-2xl">{coveragePercent}%</span>
          <span className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">Valid</span>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:gap-x-6 sm:gap-y-2.5 sm:grid-cols-1 min-w-0">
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
