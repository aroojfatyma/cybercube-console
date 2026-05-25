"use client"

import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { cn } from "@/lib/utils"

/** Visible on dark cards — Recharts does not resolve CSS variables in SVG. */
export const ORG_METRIC_CHART_PRIMARY = "#a78bfa"
export const ORG_METRIC_CHART_EMERALD = "#34d399"

export type OrganizationOverviewMetricCardProps = {
  title: string
  value: number | string
  subtitle: string
  icon: React.ReactNode
  iconClassName?: string
  sparklineData?: { v: number }[]
  strokeColor?: string
  fillOpacity?: number
}

function decorativeSparkline(seed: number, points = 8): { v: number }[] {
  const base = Math.max(Number(seed) || 1, 1)
  return Array.from({ length: points }, (_, i) => {
    const wobble = 0.55 + 0.45 * Math.sin(i * 0.85 + base * 0.13)
    const trend = 0.75 + (i / Math.max(points - 1, 1)) * 0.35
    return { v: Math.max(2, Math.round(base * wobble * trend * 0.12 + i + 2)) }
  })
}

export function buildMetricSparkline(seed: number): { v: number }[] {
  return decorativeSparkline(seed)
}

export function OrganizationOverviewMetricCard({
  title,
  value,
  subtitle,
  icon,
  iconClassName = "bg-primary/15 text-primary",
  sparklineData,
  strokeColor = ORG_METRIC_CHART_PRIMARY,
  fillOpacity = 0.5,
}: OrganizationOverviewMetricCardProps) {
  const data = sparklineData?.length ? sparklineData : buildMetricSparkline(typeof value === "number" ? value : 12)
  const gradientId = `org-metric-${title.replace(/\s+/g, "-").toLowerCase()}`

  return (
    <div
      className={cn(
        "flex min-w-0 items-center rounded-md border border-border bg-card/80 transition-colors hover:border-primary/30",
        "gap-2 px-2 py-1.5",
        "sm:gap-2.5 sm:rounded-lg sm:px-2.5 sm:py-2",
        "md:gap-3 md:px-3.5 md:py-2.5",
        "lg:gap-4 lg:rounded-xl lg:px-4 lg:py-3.5",
        "xl:px-5 xl:py-4",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md",
          "h-7 w-7 sm:h-8 sm:w-8 sm:rounded-lg",
          "md:h-10 md:w-10",
          "lg:h-12 lg:w-12 lg:rounded-xl",
          iconClassName,
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "font-medium leading-tight text-muted-foreground truncate",
            "text-[9px] sm:text-[10px] md:text-xs lg:text-sm",
          )}
        >
          {title}
        </p>
        <p
          className={cn(
            "font-bold tabular-nums leading-none text-foreground",
            "text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl",
          )}
        >
          {value}
        </p>
        <p
          className={cn(
            "mt-0.5 truncate text-muted-foreground",
            "text-[8px] sm:text-[9px] md:text-[10px] lg:text-xs xl:text-sm",
          )}
        >
          {subtitle}
        </p>
      </div>
      <div
        className={cn(
          "hidden shrink-0 sm:block",
          "h-6 w-12 sm:h-7 sm:w-14",
          "md:h-9 md:w-[4.5rem]",
          "lg:h-11 lg:w-20 xl:h-12 xl:w-24",
        )}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={fillOpacity} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={strokeColor}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
