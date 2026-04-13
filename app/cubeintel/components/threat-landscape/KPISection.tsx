"use client"

import { useEffect, useState } from "react"

function AnimatedValue({ value }: { value: number | string }) {
  const [displayValue, setDisplayValue] = useState<number | string>(0)

  useEffect(() => {
    if (typeof value === "string") {
      setDisplayValue(value)
      return
    }
    const finalValue = parseInt(String(value), 10)
    if (!Number.isNaN(finalValue)) {
      let current = 0
      const increment = Math.max(1, finalValue / 40)
      const timer = setInterval(() => {
        current += increment
        if (current >= finalValue) {
          setDisplayValue(finalValue)
          clearInterval(timer)
        } else {
          setDisplayValue(Math.floor(current))
        }
      }, 25)
      return () => clearInterval(timer)
    }
    setDisplayValue(value)
  }, [value])

  return <span className="kpi-value">{displayValue}</span>
}

function KPICard({
  glowColor,
  icon,
  value,
  label,
  trend,
  trendType,
  claims,
}: {
  glowColor: string
  icon: React.ReactNode
  value: number | string
  label: string
  trend?: string
  trendType?: "up" | "down"
  claims?: string
}) {
  const isEntityCard = claims != null

  return (
    <div className={`kpi-card${isEntityCard ? " entity-card" : ""}`}>
      <div className={`kpi-glow ${glowColor}`} />
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-data">
        {isEntityCard && <span className="kpi-label">{label}</span>}
        <div className={`kpi-value-wrap${isEntityCard ? " entity-value" : ""}`}>
          <AnimatedValue value={value} />
        </div>
        {!isEntityCard && <span className="kpi-label">{label}</span>}
        {claims != null && <span className="kpi-claims">{claims}</span>}
      </div>
      {trend != null && <div className={`kpi-trend ${trendType}`}>{trend}</div>}
    </div>
  )
}

type Stats = {
  totalClaims: number
  totalRansomware: number
  totalDDoS: number
  mostTargetedCountry: { name: string; count: number } | null
  mostTargetedIndustry: { name: string; count: number } | null
}

const DEFAULT_STATS: Stats = {
  totalClaims: 0,
  totalRansomware: 0,
  totalDDoS: 0,
  mostTargetedCountry: null,
  mostTargetedIndustry: null,
}

export default function KPISection({ data, loading }: { data?: Stats | null; loading?: boolean }) {
  const stats = data ?? DEFAULT_STATS

  return (
    <div className="kpi-row">
      <KPICard
        glowColor="red"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        }
        value={loading ? "—" : stats.totalClaims}
        label="Total Threat Claims"
      />
      <KPICard
        glowColor="orange"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <rect x={3} y={11} width={18} height={11} rx={2} />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        }
        value={loading ? "—" : stats.totalRansomware}
        label="Total Ransomware Attacks"
      />
      <KPICard
        glowColor="cyan"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        }
        value={loading ? "—" : stats.totalDDoS}
        label="Total DDoS Attacks"
      />
      <KPICard
        glowColor="purple"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx={12} cy={12} r={10} />
            <path d="M12 2c2.5 2 4 5 4 10s-1.5 8-4 10-4-5-4-10 1.5-8 4-10" />
            <path d="M2 12h20" />
          </svg>
        }
        value={loading ? "—" : (stats.mostTargetedCountry?.name ?? "—")}
        label="Top Targeted Country"
        claims={stats.mostTargetedCountry != null ? `${stats.mostTargetedCountry.count} claims` : undefined}
      />
      <KPICard
        glowColor="green"
        icon={
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        }
        value={loading ? "—" : (stats.mostTargetedIndustry?.name ?? "—")}
        label="Top Targeted Industry"
        claims={stats.mostTargetedIndustry != null ? `${stats.mostTargetedIndustry.count} claims` : undefined}
      />
    </div>
  )
}
