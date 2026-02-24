"use client"

import { Fragment } from "react"
import type { RiskMatrixData } from "@/hooks/use-risk-profile-data"

export interface RiskMatrixProps {
  data?: RiskMatrixData | null
}

export function RiskMatrix({ data }: RiskMatrixProps) {
  const categories = data?.categories ?? []
  const issueTypes = data?.issueTypes ?? []
  const rows = data?.rows ?? []
  const colCount = issueTypes.length

  return (
    <div className="dashboard-card h-full flex flex-col min-w-0">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Category × Issue Type Matrix</h3>
      <div
        className="grid gap-y-2 gap-x-2 text-xs overflow-x-auto"
        style={{ gridTemplateColumns: `minmax(80px,1fr) repeat(${colCount}, minmax(60px, 1fr))` }}
      >
        <div className="min-w-0" aria-hidden />
        {issueTypes.map((type, i) => (
          <div
            key={i}
            className={`flex items-center justify-center font-semibold uppercase tracking-wider text-muted-foreground min-w-0 ${type.color}`}
          >
            {type.label}
          </div>
        ))}
        {rows.map((row, rowIdx) => (
          <Fragment key={rowIdx}>
            <div className="min-w-0 flex items-center text-muted-foreground font-medium truncate" title={row.category}>
              {row.category}
            </div>
            {row.counts.map((count, colIdx) => {
              const type = issueTypes[colIdx]
              const isZero = count === 0
              return (
                <div
                  key={`row-${rowIdx}-col-${colIdx}`}
                  className={`
                    h-12 rounded-lg flex items-center justify-center font-mono text-lg font-semibold tabular-nums transition-colors hover:bg-muted/30 cursor-default min-w-0
                    ${isZero ? "bg-muted/50 text-muted-foreground/50" : `${type?.bg ?? "bg-muted/50"} ${type?.color ?? "text-muted-foreground"} border border-border`}
                  `}
                >
                  {count}
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
      {categories.length === 0 && (
        <p className="text-xs text-muted-foreground py-4">No matrix data.</p>
      )}
    </div>
  )
}
