"use client"

import { useEffect, useRef } from "react"
import { Package, RotateCcw, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusFilterSelect } from "@/components/organization/status-filter-select"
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
}

export function SubscriptionFiltersBar({
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
}: SubscriptionFiltersBarProps) {
  const searchRef = useRef<HTMLInputElement>(null)

  const hasActiveFilters = statusFilter !== "All" || searchQuery.trim().length > 0

  const clearAll = () => {
    onSearchQueryChange("")
    onStatusFilterChange("All")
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchRef}
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Search by subscription name or ID..."
          className="h-10 border-border bg-card/40 pl-9 pr-14"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </div>

      <div className="w-full shrink-0 sm:w-[11.5rem] md:w-48">
        <StatusFilterSelect
          value={statusFilter}
          onChange={onStatusFilterChange}
          options={STATUS_OPTIONS}
          displayLabels={statusDisplayLabel}
          icon={Package}
        />
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!hasActiveFilters}
        onClick={clearAll}
        className={cn(
          "h-10 shrink-0 gap-2 sm:h-10",
          hasActiveFilters
            ? "text-primary hover:bg-primary/10 hover:text-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <RotateCcw className="h-4 w-4" />
        Clear filters
      </Button>
    </div>
  )
}
