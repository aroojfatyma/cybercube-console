"use client"

import { useEffect, useMemo, useRef } from "react"
import { Card } from "@/components/ui/card"
import { CUBEX_CHART_BAR_COLOR, CUBEX_CHART_CARD_GLOW } from "./chart-tokens"

export type ActivityMonth = {
  key: string
  month: string
  value: number
}

type ActivityTrackerProps = {
  /** Incident counts per period, ordered oldest to newest. */
  dataPoints: { key: string; label: string; count: number }[]
  subtitle?: string
  isLoading?: boolean
}

export function ActivityTracker({ dataPoints, subtitle, isLoading = false }: ActivityTrackerProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const { activityData, gridLines, maxValue } = useMemo(() => {
    const data = dataPoints.map((item) => ({
      key: item.key,
      month: item.label,
      value: item.count,
    }))
    const max = Math.max(...data.map((d) => d.value), 1)
    const rawLines =
      max <= 10
        ? [max, Math.ceil(max * 0.6), Math.ceil(max * 0.3), 0].filter((v) => v >= 0)
        : [max, Math.ceil(max * 0.66), Math.ceil(max * 0.33), Math.ceil(max * 0.1), 0].filter((v) => v >= 0)
    const lines = [...new Set(rawLines)].sort((a, b) => b - a)
    return { activityData: data, gridLines: lines, maxValue: max }
  }, [dataPoints])
  const hasData = activityData.some((item) => item.value > 0)
  const chartMinWidth = useMemo(() => Math.max(activityData.length * 56, 320), [activityData.length])

  useEffect(() => {
    if (isLoading || !hasData) return
    const container = scrollContainerRef.current
    if (!container) return

    const scrollToLatest = () => {
      container.scrollLeft = container.scrollWidth
    }

    scrollToLatest()
    const frameId = window.requestAnimationFrame(scrollToLatest)
    return () => window.cancelAnimationFrame(frameId)
  }, [activityData, hasData, isLoading])

  return (
    <Card className="glass-card p-5 relative overflow-hidden h-full w-full min-h-0 flex flex-col">
      <div
        className="absolute -left-16 -top-16 w-56 h-56 rounded-full blur-[80px] pointer-events-none"
        style={{ backgroundColor: CUBEX_CHART_CARD_GLOW }}
      />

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
                  <span key={`grid-label-${index}-${value}`} className="leading-none tabular-nums">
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
                          className="absolute left-0 right-0 border-t border-dashed border-border/60"
                          style={{ top: `${(1 - value / maxValue) * 100}%` }}
                        />
                      ))}
                    </div>

                    <div
                      className="relative h-full grid gap-2 items-end"
                      style={{ gridTemplateColumns: `repeat(${activityData.length}, 1fr)` }}
                    >
                      {activityData.map((item) => {
                        const rawHeight = maxValue > 0 ? (item.value / maxValue) * 100 : 0
                        const height = item.value > 0 ? Math.max(rawHeight, 8) : 0
                        return (
                          <div
                            key={item.key}
                            className="group relative flex flex-col items-center justify-end h-full"
                          >
                            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-medium tabular-nums text-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 pointer-events-none">
                              {item.value}
                            </span>
                            <div
                              className="w-9 rounded-full transition-opacity duration-200 group-hover:opacity-100 opacity-90"
                              style={{
                                height: `${height}%`,
                                backgroundColor: CUBEX_CHART_BAR_COLOR,
                                minHeight: item.value > 0 ? 6 : 0,
                              }}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="pt-2">
                    <div
                      className="grid gap-2 text-xs text-muted-foreground"
                      style={{ gridTemplateColumns: `repeat(${activityData.length}, 1fr)` }}
                    >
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
