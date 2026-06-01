"use client"

import { useEffect, useMemo, useRef } from "react"
import { Package, RotateCcw, Search, Shield, ShieldCheck, UserCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusFilterSelect } from "@/components/organization/status-filter-select"
import { cn } from "@/lib/utils"

const USER_TYPE_OPTIONS = ["All", "Internal", "Client"] as const

const userTypeDisplayLabel: Record<string, string> = {
  All: "All",
  Internal: "Internal",
  Client: "Client",
}

const ROLE_OPTIONS = [
  "All",
  "Trainee",
  "Security Analyst",
  "Super Admin",
  "View-Only",
  "Custom",
  "Admin",
] as const

const roleDisplayLabel: Record<string, string> = {
  All: "All",
  Trainee: "Trainee",
  "Security Analyst": "Security Analyst",
  "Super Admin": "Super Admin",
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

export type UserFiltersBarProps = {
  searchQuery: string
  onSearchQueryChange: (value: string) => void
  typeFilter: string
  onTypeFilterChange: (value: string) => void
  roleFilter: string
  onRoleFilterChange: (value: string) => void
  statusFilter: string
  onStatusFilterChange: (value: string) => void
  mfaFilter: string
  onMfaFilterChange: (value: string) => void
  /** Hidden for client-role viewers (scoped to their subscription). */
  showUserTypeFilter?: boolean
}

export function UserFiltersBar({
  searchQuery,
  onSearchQueryChange,
  typeFilter,
  onTypeFilterChange,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  mfaFilter,
  onMfaFilterChange,
  showUserTypeFilter = true,
}: UserFiltersBarProps) {
  const searchRef = useRef<HTMLInputElement>(null)

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (showUserTypeFilter && typeFilter !== "All") count += 1
    if (roleFilter !== "All") count += 1
    if (statusFilter !== "All") count += 1
    if (mfaFilter !== "All") count += 1
    return count
  }, [showUserTypeFilter, typeFilter, roleFilter, statusFilter, mfaFilter])

  const hasActiveFilters = activeFilterCount > 0 || searchQuery.trim().length > 0

  const clearAll = () => {
    onSearchQueryChange("")
    onTypeFilterChange("All")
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
    showUserTypeFilter
      ? "lg:grid lg:grid-cols-[minmax(0,2.35fr)_repeat(4,minmax(0,1fr))] lg:overflow-visible"
      : "lg:grid lg:grid-cols-[minmax(0,2.5fr)_repeat(3,minmax(0,1fr))] lg:overflow-visible",
  )

  const searchCellClass = cn(
    "min-w-0 max-lg:w-[13rem] max-lg:shrink-0 lg:min-w-0",
  )

  const dropdownCellClass = cn(
    "min-w-0 max-lg:w-[7.5rem] max-lg:shrink-0 lg:min-w-0",
  )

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

        {showUserTypeFilter ? (
          <div className={dropdownCellClass}>
            <StatusFilterSelect
              value={typeFilter}
              onChange={onTypeFilterChange}
              options={USER_TYPE_OPTIONS}
              displayLabels={userTypeDisplayLabel}
              label="User Type"
              icon={UserCircle}
            />
          </div>
        ) : null}

        <div className={dropdownCellClass}>
          <StatusFilterSelect
            value={roleFilter}
            onChange={onRoleFilterChange}
            options={ROLE_OPTIONS}
            displayLabels={roleDisplayLabel}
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
