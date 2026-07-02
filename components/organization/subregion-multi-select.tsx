"use client"

import { memo, useCallback, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import type { LucideIcon } from "lucide-react"
import { Check, ChevronDown, X } from "lucide-react"
import { ALL_SUB_REGIONS } from "@/lib/organization-data"
import {
  OrganizationFilterFieldTrigger,
  formatOrganizationFilterValue,
} from "@/components/organization/organization-filter-field-trigger"

export const SubRegionMultiSelect = memo(function SubRegionMultiSelect({
  selectedSubRegions,
  onChange,
  placeholder = "Select sub-regions...",
  filterLabel,
  filterIcon,
  allLabel = "All Sub-Regions",
  compact,
}: {
  selectedSubRegions: string[]
  onChange: (subRegions: string[]) => void
  placeholder?: string
  filterLabel?: string
  filterIcon?: LucideIcon
  allLabel?: string
  compact?: boolean
}) {
  const filterFieldMode = Boolean(filterLabel && filterIcon)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredSubRegions = useMemo(
    () => ALL_SUB_REGIONS.filter((subRegion) => 
      subRegion.toLowerCase().includes(query.toLowerCase())
    ),
    [query],
  )

  const toggleSubRegion = useCallback(
    (subRegionName: string) => {
      if (selectedSubRegions.includes(subRegionName)) {
        onChange(selectedSubRegions.filter((name) => name !== subRegionName))
        return
      }
      onChange([...selectedSubRegions, subRegionName])
    },
    [selectedSubRegions, onChange],
  )

  const handleRemove = useCallback(
    (subRegionName: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedSubRegions.filter((name) => name !== subRegionName))
    },
    [selectedSubRegions, onChange],
  )

  const displayedSubRegions = useMemo(() => {
    return selectedSubRegions.slice(0, 2)
  }, [selectedSubRegions])

  const remainingCount = useMemo(() => {
    return Math.max(0, selectedSubRegions.length - 2)
  }, [selectedSubRegions.length])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {filterFieldMode ? (
          <OrganizationFilterFieldTrigger
            label={filterLabel!}
            value={formatOrganizationFilterValue(selectedSubRegions, allLabel)}
            icon={filterIcon!}
            compact={compact}
          />
        ) : (
        <Button variant="outline" className="h-9 w-full justify-between gap-2 bg-transparent">
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedSubRegions.length === 0 ? (
              <span className="text-sm text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {displayedSubRegions.map((subRegion) => (
                  <Badge key={subRegion} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <span className="truncate max-w-[120px]">{subRegion}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(subRegion, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(subRegion, event)
                        }
                      }}
                    >
                      <X className="h-3 w-3" />
                    </span>
                  </Badge>
                ))}
                {remainingCount > 0 && (
                  <span className="text-sm text-muted-foreground flex-shrink-0">
                    +{remainingCount} more
                  </span>
                )}
              </>
            )}
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[400px] p-2">
        <Command>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search sub-regions..."
          />
          <CommandList className="max-h-[300px]">
            <CommandEmpty>No sub-regions found.</CommandEmpty>
            <CommandGroup>
              {filteredSubRegions.map((subRegion) => (
                <CommandItem
                  key={subRegion}
                  value={subRegion}
                  onSelect={() => toggleSubRegion(subRegion)}
                  className="justify-between"
                >
                  <span>{subRegion}</span>
                  {selectedSubRegions.includes(subRegion) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
