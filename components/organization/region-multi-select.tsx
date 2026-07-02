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
import { REGIONS } from "@/lib/organization-data"
import {
  OrganizationFilterFieldTrigger,
  formatOrganizationFilterValue,
} from "@/components/organization/organization-filter-field-trigger"

export const RegionMultiSelect = memo(function RegionMultiSelect({
  selectedRegions,
  onChange,
  placeholder = "Select regions...",
  filterLabel,
  filterIcon,
  allLabel = "All Regions",
  compact,
}: {
  selectedRegions: string[]
  onChange: (regions: string[]) => void
  placeholder?: string
  filterLabel?: string
  filterIcon?: LucideIcon
  allLabel?: string
  compact?: boolean
}) {
  const filterFieldMode = Boolean(filterLabel && filterIcon)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredRegions = useMemo(
    () => REGIONS.filter((region) => 
      region.name.toLowerCase().includes(query.toLowerCase())
    ),
    [query],
  )

  const toggleRegion = useCallback(
    (regionName: string) => {
      if (selectedRegions.includes(regionName)) {
        onChange(selectedRegions.filter((name) => name !== regionName))
        return
      }
      onChange([...selectedRegions, regionName])
    },
    [selectedRegions, onChange],
  )

  const handleRemove = useCallback(
    (regionName: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedRegions.filter((name) => name !== regionName))
    },
    [selectedRegions, onChange],
  )

  const displayedRegions = useMemo(() => {
    return selectedRegions.slice(0, 2)
  }, [selectedRegions])

  const remainingCount = useMemo(() => {
    return Math.max(0, selectedRegions.length - 2)
  }, [selectedRegions.length])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {filterFieldMode ? (
          <OrganizationFilterFieldTrigger
            label={filterLabel!}
            value={formatOrganizationFilterValue(selectedRegions, allLabel)}
            icon={filterIcon!}
            compact={compact}
          />
        ) : (
        <Button variant="outline" className="h-9 w-full justify-between gap-2 bg-transparent">
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedRegions.length === 0 ? (
              <span className="text-sm text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {displayedRegions.map((region) => (
                  <Badge key={region} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <span className="truncate max-w-[120px]">{region}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(region, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(region, event)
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
            placeholder="Search regions..."
          />
          <CommandList className="max-h-[300px]">
            <CommandEmpty>No regions found.</CommandEmpty>
            <CommandGroup>
              {filteredRegions.map((region) => (
                <CommandItem
                  key={region.name}
                  value={region.name}
                  onSelect={() => toggleRegion(region.name)}
                  className="justify-between"
                >
                  <span>{region.name}</span>
                  {selectedRegions.includes(region.name) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
