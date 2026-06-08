"use client"

import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { cn } from "@/lib/utils"
import { statusOptions } from "../utils/finding-helpers"

type WorkspaceFiltersProps = {
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  tagFilter: string
  onTagFilterChange: (tag: string) => void
  tagOptions: string[]
  isLoadingTagOptions?: boolean
  dateRangePreset: string
  onDateRangePresetChange: (preset: string) => void
  customDateRange: { from: string; to: string }
  onCustomDateRangeChange: (range: { from: string; to: string }) => void
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  statusCounts: Record<string, number>
  baseFilteredFindingsLength: number
  onClearFilters: () => void
  onAddFinding?: () => void
}

export function WorkspaceFilters({
  statusFilter,
  onStatusFilterChange,
  tagFilter,
  onTagFilterChange,
  tagOptions,
  isLoadingTagOptions = false,
  dateRangePreset,
  onDateRangePresetChange,
  customDateRange,
  onCustomDateRangeChange,
  searchQuery,
  onSearchQueryChange,
  statusCounts,
  baseFilteredFindingsLength,
  onClearFilters,
  onAddFinding,
}: WorkspaceFiltersProps) {
  return (
    <CardHeader className="space-y-2 pt-0 pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
        <Select value={statusFilter} onValueChange={onStatusFilterChange}>
          <SelectTrigger className="h-8 w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All</SelectItem>
            {statusOptions.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchableFilterSelect
          value={tagFilter}
          onChange={onTagFilterChange}
          options={tagOptions}
          allLabel="All tags"
          searchPlaceholder="Search tags..."
          emptyMessage={isLoadingTagOptions ? "Loading CubeX tags..." : "No CubeX tags found."}
          className="h-8 w-[170px]"
        />
        <Select value={dateRangePreset} onValueChange={onDateRangePresetChange}>
          <SelectTrigger className="h-8 w-[150px]">
            <SelectValue placeholder="Date range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Last 24 hours">Last 24 hours</SelectItem>
            <SelectItem value="Last 7 days">Last 7 days</SelectItem>
            <SelectItem value="Last 30 days">Last 30 days</SelectItem>
            <SelectItem value="Last 90 days">Last 90 days</SelectItem>
            <SelectItem value="Last year">Last year</SelectItem>
            <SelectItem value="Custom">Custom</SelectItem>
          </SelectContent>
        </Select>
        <Input
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search ID, URL, keyword, domain"
          className="h-8 w-full md:w-[240px]"
        />
        <Button size="sm" variant="ghost" onClick={onClearFilters}>
          Clear
        </Button>
        </div>
        <Button size="sm" variant="outline" className="bg-transparent">
          Export Section
        </Button>
      </div>
      <div className="flex items-center justify-between w-full gap-2 -mb-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => onStatusFilterChange("All")}
            className={cn(
              "rounded-full border border-border/70 px-2 py-1 text-xs",
              statusFilter === "All" && "border-primary/50 text-foreground",
            )}
          >
            Total: {baseFilteredFindingsLength}
          </button>
          {statusOptions.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onStatusFilterChange(status)}
              className={cn(
                "rounded-full border border-border/70 px-2 py-1 text-xs",
                statusFilter === status && "border-primary/50 text-foreground",
              )}
            >
              {status}: {statusCounts[status] ?? 0}
            </button>
          ))}
        </div>
        {onAddFinding && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="default"
              className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
              onClick={onAddFinding}
            >
              Add finding
            </Button>
          </div>
        )}
      </div>
      {dateRangePreset === "Custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={customDateRange.from}
            onChange={(event) =>
              onCustomDateRangeChange({ ...customDateRange, from: event.target.value })
            }
            className="h-8 w-[160px]"
          />
          <Input
            type="date"
            value={customDateRange.to}
            onChange={(event) =>
              onCustomDateRangeChange({ ...customDateRange, to: event.target.value })
            }
            className="h-8 w-[160px]"
          />
        </div>
      )}
    </CardHeader>
  )
}
