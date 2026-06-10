"use client"

import { useMemo } from "react"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { buildLatencyChartData, formatChartTimeLabel, type UptimeChartLogEntry } from "@/lib/uptime-monitoring"
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { uptimeType } from "./uptime-typography"

type UptimeLatencyChartProps = {
  logs: UptimeChartLogEntry[]
}

const LATENCY_STROKE = "#a78bfa"
const AXIS_TICK_COLOR = "#cbd5e1"

const chartConfig = {
  latency: {
    label: "Latency (ms)",
    color: LATENCY_STROKE,
  },
}

export function UptimeLatencyChart({ logs }: UptimeLatencyChartProps) {
  const data = buildLatencyChartData(logs)

  const yDomain = useMemo(() => {
    if (data.length === 0) return [0, 120] as [number, number]
    const max = Math.max(...data.map((d) => d.latency), 1)
    const padded = Math.ceil((max * 1.15) / 30) * 30
    return [0, Math.max(60, padded)] as [number, number]
  }, [data])

  if (data.length === 0) {
    return <p className={uptimeType.bodyMuted}>No response time data for this period.</p>
  }

  return (
    <ChartContainer
      config={chartConfig}
      className="h-[260px] w-full [&_.recharts-cartesian-axis-tick_text]:fill-slate-300 [&_.recharts-cartesian-axis-tick_text]:text-xs"
    >
      <LineChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.2)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          minTickGap={32}
          interval="preserveStartEnd"
          tick={{ fill: AXIS_TICK_COLOR, fontSize: 11 }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={44}
          domain={yDomain}
          tick={{ fill: AXIS_TICK_COLOR, fontSize: 11 }}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const row = payload?.[0]?.payload as { time?: string } | undefined
                return row?.time ? formatChartTimeLabel(row.time) : ""
              }}
              formatter={(value) => [`${Number(value).toFixed(2)} ms`, "Latency"]}
            />
          }
        />
        <Line
          type="monotone"
          dataKey="latency"
          stroke={LATENCY_STROKE}
          strokeWidth={2}
          dot={{ r: 3, fill: LATENCY_STROKE, strokeWidth: 0 }}
          activeDot={{ r: 5, fill: LATENCY_STROKE, stroke: "#fff", strokeWidth: 1 }}
        />
      </LineChart>
    </ChartContainer>
  )
}
