"use client"

import type { FilterOptions } from "./types"

type Filters = {
  timeRange: string
  region: string
  country: string
  industry: string
  category: string
}

const TIME_OPTIONS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
]

const CATEGORY_OPTIONS = [
  "All Categories",
  "Data Breach",
  "DDoS Attack",
  "Ransomware",
  "Data Leak",
  "Defacement",
  "Initial Access",
]

function Header({
  showToast,
  filters,
  filterOptions,
  onFilterChange,
  loading,
}: {
  showToast: (msg: string) => void
  filters: Filters
  filterOptions: FilterOptions
  onFilterChange: (key: keyof Filters, value: string) => void
  loading?: boolean
}) {
  return (
    <header className="header">
      <div className="header-left">
        <h1 className="title">Threat Landscape</h1>
        <p className="subtitle">Strategic overview of threat activity from adversary claims.</p>
      </div>
      <div className="filters-bar">
        <select
          className="filter-select"
          value={filters.timeRange}
          onChange={(e) => onFilterChange("timeRange", e.target.value)}
          disabled={loading}
        >
          {TIME_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={filters.region}
          onChange={(e) => onFilterChange("region", e.target.value)}
          disabled={loading}
        >
          <option value="all">All Regions</option>
          {filterOptions.regions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={filters.country}
          onChange={(e) => onFilterChange("country", e.target.value)}
          disabled={loading}
        >
          <option value="all">All Countries</option>
          {filterOptions.countries.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={filters.industry}
          onChange={(e) => onFilterChange("industry", e.target.value)}
          disabled={loading}
        >
          <option value="all">All Industries</option>
          {filterOptions.industries.map((i) => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={filters.category}
          onChange={(e) => onFilterChange("category", e.target.value)}
          disabled={loading}
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt} value={opt === "All Categories" ? "all" : opt}>{opt}</option>
          ))}
        </select>
      </div>
    </header>
  )
}

export default Header
