"use client"

import { useEffect, useMemo, useRef } from "react"
import { Package, RotateCcw, Search, Shield, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusFilterSelect } from "@/components/organization/status-filter-select"
import { cn } from "@/lib/utils"

const INTERNAL_ROLE_OPTIONS = ["All", "Trainee", "Security Analyst", "Super Admin"] as const

const internalRoleDisplayLabel: Record<string, string> = {
  All: "All",
  Trainee: "Trainee",
  "Security Analyst": "Security Analyst",
  "Super Admin": "Super Admin",
}

const CLIENT_ROLE_OPTIONS = ["All", "View-Only", "Custom", "Admin"] as const

const clientRoleDisplayLabel: Record<string, string> = {
  All: "All",
  "View-Only": "View-Only",
  Custom: "Custom",
  Admin: "Admin",
}

const STATUS_OPTIONS = ["All", "Invited", "Active", "Suspended", "Deactivated"] as const

const statusDisplayLabel: Record<string, string> = {
  All: "All",
  Invited: "Invited",
  Active: "Active",
  Suspended: "Suspended",
  Deactivated: "Deactivated",
}

const MFA_OPTIONS = ["All", "Enforced", "Optional"] as const

const mfaDisplayLabel: Record<string, string> = {
  All: "All",
  Enforced: "Enforced",
  Optional: "Optional",
}

export type UserFiltersAudience = "internal" | "client"

export type UserFiltersBarProps = {
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  /** Which tab is active — drives role filter options. */
  audience: UserFiltersAudience
  roleFilter: string
  onRoleFilterChange: (value: string) => void
  statusFilter: string
  onStatusFilterChange: (value: string) => void
  mfaFilter: string
  onMfaFilterChange: (value: string) => void
}

export function UserFiltersBar({
  searchQuery,
  onSearchQueryChange,
  audience,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  mfaFilter,
  onMfaFilterChange,
}: UserFiltersBarProps) {
  const searchRef = useRef<HTMLInputElement>(null)

  const roleOptions = audience === "internal" ? INTERNAL_ROLE_OPTIONS : CLIENT_ROLE_OPTIONS
  const roleDisplayLabels = audience === "internal" ? internalRoleDisplayLabel : clientRoleDisplayLabel

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (roleFilter !== "All") count += 1
    if (statusFilter !== "All") count += 1
    if (mfaFilter !== "All") count += 1
    return count
  }, [roleFilter, statusFilter, mfaFilter])

  const hasActiveFilters = activeFilterCount > 0 || searchQuery.trim().length > 0

  const clearAll = () => {
    onSearchQueryChange("")
    onRoleFilterChange("All")
    onStatusFilterChange("All")
    onMfaFilterChange("All")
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

  const filtersRowClass = cn(
    "flex items-stretch gap-1.5 lg:gap-2",
    "max-lg:overflow-x-auto max-lg:flex-nowrap max-lg:pb-1 max-lg:scrollbar-no-arrows",
    "lg:grid lg:grid-cols-[minmax(0,2.5fr)_repeat(3,minmax(0,1fr))] lg:overflow-visible",
  )

  const searchCellClass = cn("min-w-0 max-lg:w-[13rem] max-lg:shrink-0 lg:min-w-0")

  const dropdownCellClass = cn("min-w-0 max-lg:w-[7.5rem] max-lg:shrink-0 lg:min-w-0")

  return (
    <div className="space-y-1">
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!hasActiveFilters}
          onClick={clearAll}
          className={cn(
            "h-8 shrink-0 gap-1.5 px-2",
            hasActiveFilters
              ? "text-primary hover:bg-primary/10 hover:text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <RotateCcw className="h-4 w-4" />
          Clear filters
        </Button>
      </div>

      <div className={filtersRowClass}>
        <div className={searchCellClass}>
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search by name or email..."
              className="h-10 w-full border-border bg-card/40 pl-9 pr-10 sm:pr-14"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground md:inline">
              ⌘K
            </kbd>
          </div>
        </div>

        <div className={dropdownCellClass}>
          <StatusFilterSelect
            value={roleFilter}
            onChange={onRoleFilterChange}
            options={roleOptions}
            displayLabels={roleDisplayLabels}
            label="Role"
            icon={Shield}
          />
        </div>

        <div className={dropdownCellClass}>
          <StatusFilterSelect
            value={statusFilter}
            onChange={onStatusFilterChange}
            options={STATUS_OPTIONS}
            displayLabels={statusDisplayLabel}
            label="Status"
            icon={Package}
          />
        </div>

        <div className={dropdownCellClass}>
          <StatusFilterSelect
            value={mfaFilter}
            onChange={onMfaFilterChange}
            options={MFA_OPTIONS}
            displayLabels={mfaDisplayLabel}
            label="MFA"
            icon={ShieldCheck}
          />
        </div>
      </div>
    </div>
  )
}
