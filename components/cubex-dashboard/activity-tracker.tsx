"use client"

import { useMemo } from "react"
import { Card } from "@/components/ui/card"

export type ActivityMonth = {
  month: string
  value: number
  color: string
  glow: string
}

const palette = [
  { color: "oklch(0.7 0.22 285)", glow: "oklch(0.7 0.22 285 / 0.35)" },
  { color: "oklch(0.68 0.18 285)", glow: "oklch(0.68 0.18 285 / 0.35)" },
  { color: "oklch(0.88 0.04 285)", glow: "oklch(0.88 0.04 285 / 0.3)" },
  { color: "oklch(0.92 0.02 285)", glow: "oklch(0.92 0.02 285 / 0.3)" },
  { color: "oklch(0.7 0.18 200)", glow: "oklch(0.7 0.18 200 / 0.35)" },
  { color: "oklch(0.85 0.16 95)", glow: "oklch(0.85 0.16 95 / 0.35)" },
  { color: "oklch(0.82 0.16 70)", glow: "oklch(0.82 0.16 70 / 0.35)" },
  { color: "oklch(0.78 0.18 45)", glow: "oklch(0.78 0.18 45 / 0.35)" },
  { color: "oklch(0.72 0.18 25)", glow: "oklch(0.72 0.18 25 / 0.35)" },
]

type ActivityTrackerProps = {
  /** Incident counts per month, ordered oldest to newest. Keys like "Apr", "May", ... */
  countsByMonth: { month: string; count: number }[]
}

export function ActivityTracker({ countsByMonth }: ActivityTrackerProps) {
  const { activityData, gridLines, maxValue } = useMemo(() => {
    const data = countsByMonth.map((item, i) => ({
      month: item.month,
      value: item.count,
      color: palette[i % palette.length].color,
      glow: palette[i % palette.length].glow,
    }))
    const max = Math.max(...data.map((d) => d.value), 1)
    const rawLines =
      max <= 10
        ? [max, Math.ceil(max * 0.6), Math.ceil(max * 0.3)]
        : [max, Math.ceil(max * 0.66), Math.ceil(max * 0.33), Math.ceil(max * 0.1)]
    // Dedupe and sort descending so Y-axis labels are unique and ordered
    const lines = [...new Set(rawLines.filter((l) => l >= 0))].sort((a, b) => b - a)
    return { activityData: data, gridLines: lines, maxValue: max }
  }, [countsByMonth])

  return (
    <Card className="glass-card p-5 relative overflow-hidden">
      <div className="absolute -left-16 -top-16 w-56 h-56 bg-purple/12 rounded-full blur-[80px]" />
      <div className="absolute -right-20 top-10 w-52 h-52 bg-cyan/10 rounded-full blur-[90px]" />

      <div className="relative">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold">Activity Tracker</h3>
          <p className="text-sm text-muted-foreground">Activity over the last 9 months</p>
        </div>

        <div className="mt-6">
          <div className="grid grid-cols-[32px_1fr] gap-3">
            <div className="relative h-[260px] text-xs text-muted-foreground flex flex-col justify-between pb-6">
              {gridLines.map((value, index) => (
                <span key={`grid-label-${index}-${value}`} className="leading-none">
                  {value}
                </span>
              ))}
            </div>

            <div className="relative h-[260px] pb-6">
              <div className="absolute inset-x-0 top-0 bottom-0">
                {gridLines.map((value, index) => (
                  <div
                    key={`grid-line-${index}-${value}`}
                    className="absolute left-0 right-0 border-t border-dashed border-border/70"
                    style={{ top: `${(1 - value / maxValue) * 100}%` }}
                  />
                ))}
              </div>

              <div className="relative h-full grid gap-3 items-end" style={{ gridTemplateColumns: `repeat(${activityData.length}, 1fr)` }}>
                {activityData.map((item) => {
                  const height = (item.value / maxValue) * 100
                  return (
                    <div key={item.month} className="relative flex items-end justify-center h-full">
                      <div
                        className="relative w-11 rounded-[28px] border border-white/60 overflow-hidden mx-auto"
                        style={{
                          height: `${height}%`,
                          background: `linear-gradient(180deg, ${item.color} 0%, ${item.color} 55%, oklch(0.98 0 0 / 0.75) 100%)`,
                          boxShadow: `0 12px 26px ${item.glow}`,
                        }}
                      >
                        <div className="absolute inset-1 rounded-[22px] bg-gradient-to-br from-white/45 via-white/20 to-transparent" />
                        <div className="absolute -top-2 left-2 right-2 h-6 rounded-full bg-white/40 blur-[1px]" />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="col-start-2 pt-2">
              <div className="grid gap-3 text-xs text-muted-foreground" style={{ gridTemplateColumns: `repeat(${activityData.length}, 1fr)` }}>
                {activityData.map((item) => (
                  <div key={`label-${item.month}`} className="text-center">
                    {item.month}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="relative h-2 rounded-full bg-gradient-to-r from-purple/30 via-cyan/35 to-amber/30 shadow-[0_6px_16px_rgba(122,92,255,0.2)]">
              <span className="absolute left-[40%] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-cyan/70 shadow-[0_0_12px_rgba(0,190,220,0.5)]" />
              <span className="absolute left-[70%] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-amber/70 shadow-[0_0_12px_rgba(255,190,90,0.5)]" />
              <span className="absolute left-[94%] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-rose-300/80 shadow-[0_0_10px_rgba(255,130,140,0.45)]" />
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
