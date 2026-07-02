'use client'

import { AreaChart, Area, ResponsiveContainer } from 'recharts'

interface ComplianceKpiSparklineCardProps {
  value: number | string
  label: string
  icon: React.ReactNode
  /** When omitted or empty, no sparkline is rendered (avoids placeholder charts). */
  sparklineData?: { v: number }[]
  accentClass: string
  strokeColor: string
  valueClass?: string
}

export function ComplianceKpiSparklineCard({
  value,
  label,
  icon,
  sparklineData,
  accentClass,
  strokeColor,
  valueClass = 'text-foreground',
}: ComplianceKpiSparklineCardProps) {
  const gradientId = `spark-${label.replace(/\s/g, '-')}-${Math.random().toString(36).slice(2)}`
  const showSparkline = Array.isArray(sparklineData) && sparklineData.length > 0
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/30 hover:shadow-md">
      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${accentClass}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-2xl font-bold tabular-nums ${valueClass}`}>{value}</p>
        <p className="text-sm text-muted-foreground">{label}</p>
        {showSparkline && (
          <div className="mt-2 h-12 w-full opacity-70">
            <ResponsiveContainer width="100%" height={50}>
              <AreaChart data={sparklineData}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="v" stroke={strokeColor} strokeWidth={2} fill={`url(#${gradientId})`} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )
}
