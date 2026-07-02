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
import { INDUSTRIES } from "@/lib/organization-data"
import {
  OrganizationFilterFieldTrigger,
  formatOrganizationFilterValue,
} from "@/components/organization/organization-filter-field-trigger"

export const IndustryMultiSelect = memo(function IndustryMultiSelect({
  selectedIndustries,
  onChange,
  placeholder = "Select industries...",
  filterLabel,
  filterIcon,
  allLabel = "All Industries",
  compact,
}: {
  selectedIndustries: string[]
  onChange: (industries: string[]) => void
  placeholder?: string
  filterLabel?: string
  filterIcon?: LucideIcon
  allLabel?: string
  compact?: boolean
}) {
  const filterFieldMode = Boolean(filterLabel && filterIcon)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredIndustries = useMemo(
    () => INDUSTRIES.filter((industry) => 
      industry.toLowerCase().includes(query.toLowerCase())
    ),
    [query],
  )

  const toggleIndustry = useCallback(
    (industryName: string) => {
      if (selectedIndustries.includes(industryName)) {
        onChange(selectedIndustries.filter((name) => name !== industryName))
        return
      }
      onChange([...selectedIndustries, industryName])
    },
    [selectedIndustries, onChange],
  )

  const handleRemove = useCallback(
    (industryName: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedIndustries.filter((name) => name !== industryName))
    },
    [selectedIndustries, onChange],
  )

  const displayedIndustries = useMemo(() => {
    return selectedIndustries.slice(0, 2)
  }, [selectedIndustries])

  const remainingCount = useMemo(() => {
    return Math.max(0, selectedIndustries.length - 2)
  }, [selectedIndustries.length])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {filterFieldMode ? (
          <OrganizationFilterFieldTrigger
            label={filterLabel!}
            value={formatOrganizationFilterValue(selectedIndustries, allLabel)}
            icon={filterIcon!}
            compact={compact}
          />
        ) : (
        <Button variant="outline" className="h-9 w-full justify-between gap-2 bg-transparent">
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedIndustries.length === 0 ? (
              <span className="text-sm text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {displayedIndustries.map((industry) => (
                  <Badge key={industry} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <span className="truncate max-w-[120px]">{industry}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(industry, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(industry, event)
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
            placeholder="Search industries..."
          />
          <CommandList className="max-h-[300px]">
            <CommandEmpty>No industries found.</CommandEmpty>
            <CommandGroup>
              {filteredIndustries.map((industry) => (
                <CommandItem
                  key={industry}
                  value={industry}
                  onSelect={() => toggleIndustry(industry)}
                  className="justify-between"
                >
                  <span>{industry}</span>
                  {selectedIndustries.includes(industry) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
