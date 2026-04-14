"use client"

import { useEffect, useMemo, useRef } from "react"
import { Card } from "@/components/ui/card"

export type ActivityMonth = {
  key: string
  month: string
  value: number
  color: string
  glow: string
}

const palette = [
  { color: "#7C5BC8", glow: "rgba(124, 91, 200, 0.35)" },
  { color: "#7C5BC8", glow: "rgba(124, 91, 200, 0.35)" },
  { color: "#7C5BC8", glow: "rgba(124, 91, 200, 0.35)" },
  { color: "#7C5BC8", glow: "rgba(124, 91, 200, 0.35)" },
  { color: "#7C5BC8", glow: "rgba(124, 91, 200, 0.35)" },
]

type ActivityTrackerProps = {
  /** Incident counts per period, ordered oldest to newest. */
  dataPoints: { key: string; label: string; count: number }[]
  subtitle?: string
  isLoading?: boolean
}

export function ActivityTracker({ dataPoints, subtitle, isLoading = false }: ActivityTrackerProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const { activityData, gridLines, maxValue } = useMemo(() => {
    const data = dataPoints.map((item, i) => ({
      key: item.key,
      month: item.label,
      value: item.count,
      color: palette[i % palette.length].color,
      glow: palette[i % palette.length].glow,
    }))
    const max = Math.max(...data.map((d) => d.value), 1)
    const rawLines =
      max <= 10
        ? [max, Math.ceil(max * 0.6), Math.ceil(max * 0.3), 0].filter((v) => v >= 0)
        : [max, Math.ceil(max * 0.66), Math.ceil(max * 0.33), Math.ceil(max * 0.1), 0].filter((v) => v >= 0)
    // Dedupe and sort descending so Y-axis labels are unique and ordered
    const lines = [...new Set(rawLines)].sort((a, b) => b - a)
    return { activityData: data, gridLines: lines, maxValue: max }
  }, [dataPoints])
  const hasData = activityData.some((item) => item.value > 0)
  const chartMinWidth = useMemo(() => Math.max(activityData.length * 62, 320), [activityData.length])

  useEffect(() => {
    if (isLoading || !hasData) return
    const container = scrollContainerRef.current
    if (!container) return

    // Default to the latest buckets (right side) so users don't land on older empty periods.
    const scrollToLatest = () => {
      container.scrollLeft = container.scrollWidth
    }

    scrollToLatest()
    const frameId = window.requestAnimationFrame(scrollToLatest)
    return () => window.cancelAnimationFrame(frameId)
  }, [activityData, hasData, isLoading])

  return (
    <Card className="glass-card p-5 relative overflow-hidden h-full w-full min-h-0 flex flex-col">
      <div className="absolute -left-16 -top-16 w-56 h-56 rounded-full blur-[80px]" style={{ backgroundColor: "rgba(124, 91, 200, 0.12)" }} />
      <div className="absolute -right-20 top-10 w-52 h-52 rounded-full blur-[90px]" style={{ backgroundColor: "rgba(125, 95, 168, 0.1)" }} />

      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="space-y-1 flex-shrink-0">
          <h3 className="text-lg font-semibold">Activity Tracker</h3>
          <p className="text-sm text-muted-foreground">{subtitle ?? "Activity trend for selected period"}</p>
        </div>

        <div className="mt-4 flex-1 min-h-0 flex flex-col min-h-[160px]">
          {isLoading ? (
            <div className="flex h-full min-h-[180px] items-center justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
            </div>
          ) : !hasData ? (
            <div className="flex h-full min-h-[180px] items-center justify-center text-center">
              <p className="text-sm text-muted-foreground">No activity recorded for this period.</p>
            </div>
          ) : (
            <div className="grid grid-cols-[32px_1fr] gap-3 flex-1 min-h-0">
              <div className="relative h-[180px] text-xs text-muted-foreground flex flex-col justify-between pb-1">
                {gridLines.map((value, index) => (
                  <span key={`grid-label-${index}-${value}`} className="leading-none">
                    {value}
                  </span>
                ))}
              </div>

              <div ref={scrollContainerRef} className="min-w-0 overflow-x-auto pb-1" style={{ scrollbarWidth: "thin" }}>
                <div style={{ minWidth: `${chartMinWidth}px` }}>
                  <div className="relative h-[180px] pb-2">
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
                        // Scale bar by value; ensure non-zero values have at least 12% height so they're visible
                        const rawHeight = maxValue > 0 ? (item.value / maxValue) * 100 : 0
                        const height = item.value > 0 ? Math.max(rawHeight, 12) : 0
                        return (
                          <div key={item.key} className="relative flex items-end justify-center h-full">
                            <div
                              className="relative w-11 min-h-[6px] rounded-[28px] border border-white/60 overflow-hidden mx-auto max-h-full"
                              style={{
                                height: `${height}%`,
                                background: `linear-gradient(180deg, rgba(124, 91, 200, 0.95) 0%, rgba(124, 91, 200, 0.82) 55%, rgba(167, 139, 250, 0.55) 100%)`,
                                boxShadow: `0 10px 22px ${item.glow}`,
                              }}
                            >
                              <div className="absolute inset-1 rounded-[22px] bg-gradient-to-br from-[#c4b5fd]/45 via-[#a78bfa]/15 to-transparent" />
                              <div className="absolute -top-2 left-2 right-2 h-6 rounded-full bg-[#ddd6fe]/40 blur-[1px]" />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="pt-2">
                    <div className="grid gap-3 text-xs text-muted-foreground" style={{ gridTemplateColumns: `repeat(${activityData.length}, 1fr)` }}>
                      {activityData.map((item) => (
                        <div key={`label-${item.key}`} className="text-center whitespace-nowrap">
                          {item.month}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
