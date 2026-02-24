"use client"

import type { SeverityCounts } from "@/hooks/use-risk-profile-data"

/** Standard security semantics: Critical=Red, High=Orange, Medium=Yellow, Low=Green, Info=Cyan */
const SEVERITY_BAR = [
  { key: "critical" as const, label: "Critical", color: "bg-destructive", glow: "shadow-[0_0_10px_var(--destructive)]" },
  { key: "high" as const, label: "High", color: "bg-orange-500", glow: "shadow-[0_0_8px_#f97316]" },
  { key: "medium" as const, label: "Medium", color: "bg-yellow-500", glow: "shadow-[0_0_6px_#eab308]" },
  { key: "low" as const, label: "Low", color: "bg-green-500", glow: "shadow-[0_0_5px_#22c55e]" },
  { key: "info" as const, label: "Info", color: "bg-cyan-500", glow: "shadow-[0_0_5px_#06b6d4]" },
]

export interface SeverityBreakdownProps {
  counts?: SeverityCounts
}

export function SeverityBreakdown({ counts }: SeverityBreakdownProps) {
  const data = SEVERITY_BAR.map((item) => ({
    ...item,
    value: counts?.[item.key] ?? 0,
  }))
  const total = data.reduce((acc, curr) => acc + curr.value, 0)

  return (
    <div className="dashboard-card h-full flex flex-col min-w-0">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">Severity Breakdown</h3>
        <div className="flex gap-2">
          {data.map((d, i) => d.value > 0 && (
            <div key={i} className={`w-1.5 h-1.5 rounded-full ${d.color}`} aria-hidden />
          ))}
        </div>
      </div>
      <div className="flex-1 flex flex-col justify-center min-h-0">
        <div className="h-4 w-full bg-muted rounded-full overflow-hidden flex">
          {data.map((item, i) => {
            if (item.value === 0) return null
            const width = total > 0 ? (item.value / total) * 100 : 0
            return (
              <div
                key={i}
                className={`h-full ${item.color} ${item.glow} hover:brightness-110 transition-all`}
                style={{ width: `${width}%` }}
                title={`${item.label}: ${item.value}`}
              />
            )
          })}
        </div>
        <div className="flex justify-between mt-3 text-xs text-muted-foreground">
          {data.map((item, i) => (
            <div key={i} className={`flex flex-col items-center gap-1 ${item.value === 0 ? "opacity-30 grayscale" : ""}`}>
              <span className="text-xs font-medium uppercase tracking-wider">{item.label}</span>
              <span className={`font-mono font-semibold tabular-nums ${item.value > 0 ? "text-foreground" : ""}`}>{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
