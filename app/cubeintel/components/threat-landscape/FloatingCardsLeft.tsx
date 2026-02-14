"use client"

import { useEffect, useRef } from "react"

function MiniBar({ label, value, percent }: { label: string; value: string; percent: string }) {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (barRef.current) {
      barRef.current.style.width = "0%"
      const t = setTimeout(() => {
        if (barRef.current) barRef.current.style.width = percent
      }, 100)
      return () => clearTimeout(t)
    }
  }, [percent])

  return (
    <div className="mini-bar-item">
      <span>{label}</span>
      <div className="mini-bar-track">
        <div ref={barRef} className="mini-bar-fill" style={{ width: percent }} />
      </div>
      <span>{value}</span>
    </div>
  )
}

const INDUSTRY_COLORS = ["purple", "blue", "cyan", "green", "orange"] as const

function IndustryBar({
  name,
  value,
  pct,
  colorRaw,
  width,
}: {
  name: string
  value: number
  pct: string
  colorRaw: string
  width: string
}) {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (barRef.current) {
      barRef.current.style.width = "0%"
      const t = setTimeout(() => {
        if (barRef.current) barRef.current.style.width = width
      }, 100)
      return () => clearTimeout(t)
    }
  }, [width])

  const fillClass = `industry-bar-fill ${colorRaw}`

  return (
    <div className="industry-bar-item">
      <div className="industry-info">
        <span className="industry-name">{name}</span>
        <span className="industry-stats">{value} <span className="pct">{pct}</span></span>
      </div>
      <div className="industry-bar-track">
        <div ref={barRef} className={fillClass} style={{ width }} />
      </div>
    </div>
  )
}

export default function FloatingCardsLeft({
  topCountries,
  topIndustries,
  loading,
}: {
  topCountries?: Array<{ name: string; count: number }>
  topIndustries?: Array<{ name: string; count: number }>
  loading?: boolean
}) {
  const countries = Array.from({ length: 5 }, (_, i) => topCountries?.[i] ?? { name: "—", count: 0 })
  const industries = Array.from({ length: 5 }, (_, i) => topIndustries?.[i] ?? { name: "—", count: 0 })

  const maxCountry = Math.max(1, ...countries.map((c) => c.count))
  const maxIndustry = Math.max(1, ...industries.map((i) => i.count))
  const totalClaims = industries.reduce((s, i) => s + i.count, 0)

  return (
    <div className="floating-cards left">
      <div className="float-card chart-card">
        <h3><span className="dot cyan" />Top Targeted Countries</h3>
        <div className="mini-bars">
          {countries.map((c, i) => (
            <MiniBar
              key={c.name + i}
              label={loading ? "—" : c.name}
              value={String(c.count)}
              percent={maxCountry ? `${Math.round((c.count / maxCountry) * 100)}%` : "0%"}
            />
          ))}
        </div>
      </div>
      <div className="float-card chart-card">
        <h3><span className="dot purple" />Top Targeted Industries</h3>
        <div className="industry-bars">
          {industries.map((ind, i) => (
            <IndustryBar
              key={ind.name + i}
              name={loading ? "—" : ind.name}
              value={ind.count}
              pct={totalClaims ? `(${((ind.count / totalClaims) * 100).toFixed(1)}%)` : ""}
              colorRaw={INDUSTRY_COLORS[i] ?? "purple"}
              width={maxIndustry ? `${Math.round((ind.count / maxIndustry) * 100)}%` : "0%"}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
