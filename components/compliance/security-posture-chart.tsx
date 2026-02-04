'use client'

interface PostureData {
  name: string
  shortName: string
  implemented: number
  missingEvidence: number
  gaps: number
  color: string
}

interface SecurityPostureChartProps {
  data: PostureData[]
  loading?: boolean
}

export function ComplianceSecurityPostureChart({ data, loading }: SecurityPostureChartProps) {
  if (loading) {
    return (
      <div className="space-y-4 pt-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="animate-pulse">
            <div className="mb-1.5 h-3 w-28 rounded bg-muted" />
            <div className="h-5 rounded-full bg-muted" />
          </div>
        ))}
      </div>
    )
  }

  const maxTotal = Math.max(...data.map((d) => d.implemented + d.missingEvidence + d.gaps), 1)

  return (
    <div className="space-y-3 sm:space-y-4 pt-2 sm:pt-4 min-w-0">
      {data.map((item) => {
        const total = item.implemented + item.missingEvidence + item.gaps
        const implementedPct = total > 0 ? (item.implemented / total) * 100 : 0
        const missingPct = total > 0 ? (item.missingEvidence / total) * 100 : 0
        const gapsPct = total > 0 ? (item.gaps / total) * 100 : 0
        const widthPct = (total / maxTotal) * 100

        return (
          <div key={item.name} className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-medium text-foreground truncate">{item.shortName}</span>
              <span className="tabular-nums text-muted-foreground shrink-0">{total} controls</span>
            </div>
            <div
              className="flex h-4 sm:h-5 w-full max-w-full overflow-hidden rounded-full border border-border bg-muted/50"
              style={{ width: `${Math.max(widthPct, 24)}%` }}
            >
              {implementedPct > 0 && (
                <div
                  className="h-full shrink-0 rounded-l-full border-r border-border"
                  style={{ width: `${implementedPct}%`, backgroundColor: item.color }}
                  title={`Implemented: ${item.implemented}`}
                />
              )}
              {missingPct > 0 && (
                <div
                  className="h-full shrink-0 bg-amber-500"
                  style={{ width: `${missingPct}%` }}
                  title={`Missing Evidence: ${item.missingEvidence}`}
                />
              )}
              {gapsPct > 0 && (
                <div
                  className="h-full shrink-0 rounded-r-full bg-destructive"
                  style={{ width: `${gapsPct}%` }}
                  title={`Gaps: ${item.gaps}`}
                />
              )}
            </div>
          </div>
        )
      })}
      <div className="mt-14 sm:mt-14 flex flex-wrap justify-center gap-3 sm:gap-4 border-t border-border pt-3 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="h-2 w-2 shrink-0 rounded-full bg-primary" />
          <span className="text-xs text-muted-foreground">Implemented</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
          <span className="text-xs text-muted-foreground">Missing Evidence</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="h-2 w-2 shrink-0 rounded-full bg-destructive" />
          <span className="text-xs text-muted-foreground">Gaps</span>
        </div>
      </div>
    </div>
  )
}
