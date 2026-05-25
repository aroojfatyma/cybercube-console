"use client"

import { useEffect, useMemo, useRef } from "react"
import {
  Factory,
  Globe,
  LayoutGrid,
  Package,
  RotateCcw,
  Search,
  Shield,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { StatusFilterSelect } from "@/components/organization/status-filter-select"
import { RegionMultiSelect } from "@/components/organization/region-multi-select"
import { SubRegionMultiSelect } from "@/components/organization/subregion-multi-select"
import { IndustryMultiSelect } from "@/components/organization/industry-multi-select"
import {
  FILTER_CELL_CLASS,
  FILTERS_ROW_CLASS,
} from "@/components/organization/organization-filters-layout"
import { cn } from "@/lib/utils"

const STATUS_OPTIONS = ["All", "Draft", "Active", "Pending", "PoC", "Expired", "Closed"] as const

const statusDisplayLabel: Record<string, string> = {
  All: "All Statuses",
  Draft: "Draft",
  Active: "Active",
  Pending: "Pending",
  PoC: "PoC",
  Expired: "Expired",
  Closed: "Closed",
}

type SubscriptionFiltersBarProps = {
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  statusFilter: string
  onStatusFilterChange: (value: string) => void
  countryFilter: string[]
  onCountryFilterChange: (countries: string[]) => void
  regionFilter: string[]
  onRegionFilterChange: (regions: string[]) => void
  subRegionFilter: string[]
  onSubRegionFilterChange: (subRegions: string[]) => void
  industryFilter: string[]
  onIndustryFilterChange: (industries: string[]) => void
}

export function SubscriptionFiltersBar({
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
  countryFilter,
  onCountryFilterChange,
  regionFilter,
  onRegionFilterChange,
  subRegionFilter,
  onSubRegionFilterChange,
  industryFilter,
  onIndustryFilterChange,
}: SubscriptionFiltersBarProps) {
  const searchRef = useRef<HTMLInputElement>(null)

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (statusFilter !== "All") count += 1
    if (countryFilter.length > 0) count += 1
    if (regionFilter.length > 0) count += 1
    if (subRegionFilter.length > 0) count += 1
    if (industryFilter.length > 0) count += 1
    return count
  }, [statusFilter, countryFilter, regionFilter, subRegionFilter, industryFilter])

  const hasActiveFilters = activeFilterCount > 0 || searchQuery.trim().length > 0

  const clearAll = () => {
    onSearchQueryChange("")
    onStatusFilterChange("All")
    onCountryFilterChange([])
    onRegionFilterChange([])
    onSubRegionFilterChange([])
    onIndustryFilterChange([])
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search by organization or Brand ID..."
            className="h-10 border-border bg-card/40 pl-9 pr-14"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            ⌘K
          </kbd>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!hasActiveFilters}
          onClick={clearAll}
          className={cn(
            "h-9 shrink-0 gap-2",
            hasActiveFilters
              ? "text-primary hover:bg-primary/10 hover:text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <RotateCcw className="h-4 w-4" />
          Clear filters
        </Button>
      </div>

      <div className={FILTERS_ROW_CLASS}>
        <div className={FILTER_CELL_CLASS}>
          <StatusFilterSelect
            value={statusFilter}
            onChange={onStatusFilterChange}
            options={STATUS_OPTIONS}
            displayLabels={statusDisplayLabel}
            icon={Package}
          />
        </div>

        <div className={FILTER_CELL_CLASS}>
          <CountryMultiSelect
            selectedCountries={countryFilter}
            onChange={onCountryFilterChange}
            filterLabel="Countries"
            filterIcon={Globe}
            allLabel="All Countries"
            compact
          />
        </div>

        <div className={FILTER_CELL_CLASS}>
          <RegionMultiSelect
            selectedRegions={regionFilter}
            onChange={onRegionFilterChange}
            filterLabel="Regions"
            filterIcon={Shield}
            allLabel="All Regions"
            compact
          />
        </div>

        <div className={FILTER_CELL_CLASS}>
          <SubRegionMultiSelect
            selectedSubRegions={subRegionFilter}
            onChange={onSubRegionFilterChange}
            filterLabel="Sub-Regions"
            filterIcon={LayoutGrid}
            allLabel="All Sub-Regions"
            compact
          />
        </div>

        <div className={FILTER_CELL_CLASS}>
          <IndustryMultiSelect
            selectedIndustries={industryFilter}
            onChange={onIndustryFilterChange}
            filterLabel="Industries"
            filterIcon={Factory}
            allLabel="All Industries"
            compact
          />
        </div>
      </div>
    </div>
  )
}
