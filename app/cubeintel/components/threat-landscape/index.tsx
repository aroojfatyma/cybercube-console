"use client"

import { useState, useEffect, useCallback } from "react"
import { fetchWithAuth } from "@/lib/utils"
import { getTimeRangeParams } from "./utils"
import type { LandscapeData, FilterOptions, ClaimListItem } from "./types"
import "./threat-landscape-dashboard.css"
import Header from "./Header"
import KPISection from "./KPISection"
import WorldMap from "./WorldMap"
import TableSection from "./TableSection"
import FloatingCardsLeft from "./FloatingCardsLeft"
import FloatingCardsRight from "./FloatingCardsRight"
import ClaimDetailModal from "./ClaimDetailModal"

function defaultCustomDates(): { customDateStart: string; customDateEnd: string } {
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - 30)
  return {
    customDateStart: start.toISOString().slice(0, 10),
    customDateEnd: end.toISOString().slice(0, 10),
  }
}

const DEFAULT_FILTERS = {
  timeRange: "90d",
  customDateStart: "",
  customDateEnd: "",
  region: "all",
  country: "all",
  industry: "all",
  category: "all",
} as const

export default function ThreatLandscapeDashboard() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<LandscapeData | null>(null)
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    regions: [],
    countries: [],
    industries: [],
  })
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    ...defaultCustomDates(),
  }))
  const [selectedClaim, setSelectedClaim] = useState<ClaimListItem | null>(null)

  const fetchLandscape = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const timeParams =
        filters.timeRange === "custom" && filters.customDateStart && filters.customDateEnd
          ? getTimeRangeParams(
              filters.timeRange,
              filters.customDateStart,
              filters.customDateEnd
            )
          : getTimeRangeParams(filters.timeRange)

      const params = new URLSearchParams({
        scope: "global",
        publishedSince: timeParams.publishedSince.toString(),
      })
      if (timeParams.publishedUntil != null) {
        params.set("publishedUntil", timeParams.publishedUntil.toString())
      }
      if (filters.region !== "all") params.append("victimRegion", filters.region)
      if (filters.country !== "all") params.append("country", filters.country)
      if (filters.industry !== "all") params.append("victimIndustry", filters.industry)
      if (filters.category !== "all") params.append("category", filters.category)

      const response = await fetchWithAuth(`/api/threat/landscape?${params.toString()}`)
      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Failed to fetch landscape data")
      }
      const json = await response.json()
      setData(json)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard")
    } finally {
      setLoading(false)
    }
  }, [
    filters.timeRange,
    filters.customDateStart,
    filters.customDateEnd,
    filters.region,
    filters.country,
    filters.industry,
    filters.category,
  ])

  useEffect(() => {
    fetchLandscape()
  }, [fetchLandscape])

  // Same filter options as Adversary Claims page (feed API)
  useEffect(() => {
    let cancelled = false
    fetchWithAuth("/api/threat/feed?page=1&limit=1&includeFilterOptions=true")
      .then((r) => r.ok ? r.json() : null)
      .then((json) => {
        if (cancelled || !json?.filterOptions) return
        setFilterOptions({
          regions: json.filterOptions.victimRegions || [],
          countries: json.filterOptions.countries || [],
          industries: json.filterOptions.victimIndustries || [],
        })
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const handleFilterChange = useCallback((key: keyof typeof filters, value: string) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value }
      if (key === "timeRange" && value === "custom" && (!prev.customDateStart || !prev.customDateEnd)) {
        return { ...next, ...defaultCustomDates() }
      }
      return next
    })
  }, [])

  if (error) {
    return (
      <div className="threat-landscape-dashboard">
        <div className="p-6 text-center text-destructive">
          <p>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="threat-landscape-dashboard cubex-dashboard-content starfield">
      <div className="bg-particles">
        <div className="particle" />
        <div className="particle" />
        <div className="particle" />
        <div className="particle" />
        <div className="particle" />
      </div>

      <Header
        filters={filters}
        filterOptions={filterOptions}
        onFilterChange={handleFilterChange}
        loading={loading}
      />
      <KPISection data={data?.stats} loading={loading} />
      <div className="main-content">
        <FloatingCardsLeft
          topCountries={data?.topCountries}
          topIndustries={data?.topIndustries}
          loading={loading}
        />
        <WorldMap claimsByCountry={data?.claimsByCountry ?? []} loading={loading} />
        <FloatingCardsRight
          attackTypeDistribution={data?.attackTypeDistribution}
          topRansomwareGroups={data?.topRansomwareGroups}
          attacksOverTime={data?.attacksOverTime}
          loading={loading}
        />
      </div>
      <TableSection
        latestClaims={data?.latestClaims}
        loading={loading}
        onViewClaim={(claim) => setSelectedClaim(claim)}
      />

      <ClaimDetailModal
        claim={selectedClaim}
        onClose={() => setSelectedClaim(null)}
        onDeleted={fetchLandscape}
      />
    </div>
  )
}
