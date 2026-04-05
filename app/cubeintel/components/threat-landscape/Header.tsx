"use client"

import { useState, useMemo } from "react"
import { ChevronDown } from "lucide-react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandItem,
  CommandGroup,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"
import type { FilterOptions } from "./types"
import { Badge } from "@/components/ui/badge"

type Filters = {
  timeRange: string
  customDateStart: string
  customDateEnd: string
  region: string
  country: string
  industry: string
  category: string
}

const TIME_OPTIONS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "custom", label: "Custom range" },
]

const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "Data Breach", label: "Data Breach" },
  { value: "DDoS Attack", label: "DDoS Attack" },
  { value: "Ransomware", label: "Ransomware" },
  { value: "Data Leak", label: "Data Leak" },
  { value: "Defacement", label: "Defacement" },
  { value: "Initial Access", label: "Initial Access" },
]

type SearchableFilterProps = {
  filterKey: keyof Filters
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onSelect: (key: keyof Filters, value: string) => void
  searchPlaceholder?: string
  disabled?: boolean
}

function SearchableFilter({
  filterKey,
  label,
  value,
  options,
  onSelect,
  searchPlaceholder = "Search...",
  disabled,
}: SearchableFilterProps) {
  const [open, setOpen] = useState(false)

  const selectedLabel = useMemo(() => {
    if (value === "all") return label
    const opt = options.find((o) => o.value === value)
    return opt?.label ?? value
  }, [value, options, label])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "filter-select filter-select-trigger inline-flex items-center justify-between gap-2 min-w-[140px]",
            disabled && "opacity-50 cursor-not-allowed"
          )}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <span className="truncate">{selectedLabel}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="threat-landscape-filter-popover w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
        sideOffset={6}
      >
        <Command className="rounded-lg border-0 bg-transparent" shouldFilter={true}>
          <CommandInput placeholder={searchPlaceholder} className="h-9 text-sm" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.label}
                  onSelect={() => {
                    onSelect(filterKey, opt.value)
                    setOpen(false)
                  }}
                  className="text-sm cursor-pointer"
                >
                  {opt.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function Header({
  filters,
  filterOptions,
  onFilterChange,
  loading,
}: {
  filters: Filters
  filterOptions: FilterOptions
  onFilterChange: (key: keyof Filters, value: string) => void
  loading?: boolean
}) {
  const regionOptions = useMemo(
    () => [
      { value: "all", label: "All Regions" },
      ...filterOptions.regions.map((r) => ({ value: r, label: r })),
    ],
    [filterOptions.regions]
  )
  const countryOptions = useMemo(
    () => [
      { value: "all", label: "All Countries" },
      ...filterOptions.countries.map((c) => ({ value: c, label: c })),
    ],
    [filterOptions.countries]
  )
  const industryOptions = useMemo(
    () => [
      { value: "all", label: "All Industries" },
      ...filterOptions.industries.map((i) => ({ value: i, label: i })),
    ],
    [filterOptions.industries]
  )

  return (
    <header className="header">
      <div className="header-left">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="title">Threat Landscape</h1>
          <Badge variant="secondary">Threat Intelligence</Badge>
        </div>
        <p className="subtitle">Strategic overview of threat activity from adversary claims.</p>
      </div>
      <div className="filters-bar">
        <select
          className="filter-select"
          value={filters.timeRange}
          onChange={(e) => onFilterChange("timeRange", e.target.value)}
          disabled={loading}
          aria-label="Time range"
        >
          {TIME_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {filters.timeRange === "custom" && (
          <div className="custom-range-inputs">
            <input
              type="date"
              className="filter-select"
              value={filters.customDateStart}
              onChange={(e) => onFilterChange("customDateStart", e.target.value)}
              disabled={loading}
              aria-label="From date"
              max={filters.customDateEnd || undefined}
            />
            <span className="custom-range-sep" aria-hidden>→</span>
            <input
              type="date"
              className="filter-select"
              value={filters.customDateEnd}
              onChange={(e) => onFilterChange("customDateEnd", e.target.value)}
              disabled={loading}
              aria-label="To date"
              min={filters.customDateStart || undefined}
            />
          </div>
        )}
        <SearchableFilter
          filterKey="region"
          label="All Regions"
          value={filters.region}
          options={regionOptions}
          onSelect={onFilterChange}
          searchPlaceholder="Search regions..."
          disabled={loading}
        />
        <SearchableFilter
          filterKey="country"
          label="All Countries"
          value={filters.country}
          options={countryOptions}
          onSelect={onFilterChange}
          searchPlaceholder="Search countries..."
          disabled={loading}
        />
        <SearchableFilter
          filterKey="industry"
          label="All Industries"
          value={filters.industry}
          options={industryOptions}
          onSelect={onFilterChange}
          searchPlaceholder="Search industries..."
          disabled={loading}
        />
        <SearchableFilter
          filterKey="category"
          label="All Categories"
          value={filters.category}
          options={CATEGORY_OPTIONS}
          onSelect={onFilterChange}
          searchPlaceholder="Search categories..."
          disabled={loading}
        />
      </div>
    </header>
  )
}

export default Header
