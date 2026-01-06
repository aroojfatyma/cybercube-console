"use client"

import { memo, useCallback, useMemo, useState, useEffect } from "react"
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
import { Check, ChevronDown, X } from "lucide-react"

type OrganizationOption = {
  id: string
  name: string
}

export const OrganizationMultiSelect = memo(function OrganizationMultiSelect({
  organizations,
  selectedIds,
  onChange,
  onRefetch,
}: {
  organizations: OrganizationOption[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  onRefetch?: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  // Refetch organizations when dropdown opens if organizations list is null/empty
  useEffect(() => {
    if (open && onRefetch) {
      // Check if organizations are null/empty (only showing "All organizations")
      const hasNoOrganizations = !organizations || organizations.length === 0
      
      if (hasNoOrganizations) {
        onRefetch().catch((error) => {
          console.warn('Failed to refetch organizations:', error)
        })
      }
    }
  }, [open, organizations, onRefetch])

  const filteredOrganizations = useMemo(
    () => organizations.filter((org) => org.name.toLowerCase().includes(query.toLowerCase())),
    [organizations, query],
  )

  const toggleOrganization = useCallback(
    (orgId: string) => {
      if (selectedIds.includes(orgId)) {
        onChange(selectedIds.filter((id) => id !== orgId))
        return
      }
      onChange([...selectedIds, orgId])
    },
    [selectedIds, onChange],
  )

  const selectedOrganizations = useMemo(
    () => organizations.filter((org) => selectedIds.includes(org.id)),
    [organizations, selectedIds],
  )

  const handleRemove = useCallback(
    (orgId: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedIds.filter((id) => id !== orgId))
    },
    [selectedIds, onChange],
  )

  const handleSelectAll = useCallback(() => {
    onChange([])
    setOpen(false)
  }, [onChange])

  const displayedOrganizations = useMemo(() => {
    return selectedOrganizations.slice(0, 2)
  }, [selectedOrganizations])

  const remainingCount = useMemo(() => {
    return Math.max(0, selectedOrganizations.length - 2)
  }, [selectedOrganizations.length])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-9 min-w-[220px] justify-between gap-2 bg-transparent">
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedOrganizations.length === 0 ? (
              <span className="text-sm text-muted-foreground">All organizations</span>
            ) : (
              <>
                {displayedOrganizations.map((org) => (
                  <Badge key={org.id} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <span className="truncate max-w-[120px]">{org.name}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(org.id, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(org.id, event)
                        }
                      }}
                    >
                      <X className="h-3 w-3" />
                    </span>
                  </Badge>
                ))}
                {remainingCount > 0 && (
                  <span className="text-sm text-muted-foreground flex-shrink-0">
                    ...
                  </span>
                )}
              </>
            )}
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-2">
        <Command>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search organizations..."
          />
          <CommandList>
            <CommandEmpty>No organizations found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="All organizations"
                onSelect={handleSelectAll}
                className="justify-between"
              >
                All organizations
                {selectedIds.length === 0 && <Check className="h-4 w-4 text-primary" />}
              </CommandItem>
              {filteredOrganizations.map((org) => (
                <CommandItem
                  key={org.id}
                  value={org.name}
                  onSelect={() => toggleOrganization(org.id)}
                  className="justify-between"
                >
                  {org.name}
                  {selectedIds.includes(org.id) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
