"use client"

import { useState } from "react"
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

export function OrganizationMultiSelect({
  organizations,
  selectedIds,
  onChange,
}: {
  organizations: OrganizationOption[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredOrganizations = organizations.filter((org) =>
    org.name.toLowerCase().includes(query.toLowerCase()),
  )

  const toggleOrganization = (orgId: string) => {
    if (selectedIds.includes(orgId)) {
      onChange(selectedIds.filter((id) => id !== orgId))
      return
    }
    onChange([...selectedIds, orgId])
  }

  const selectedOrganizations = organizations.filter((org) => selectedIds.includes(org.id))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-9 min-w-[220px] justify-between gap-2 bg-transparent">
          <div className="flex flex-1 flex-wrap items-center gap-1">
            {selectedOrganizations.length === 0 ? (
              <span className="text-sm text-muted-foreground">All organizations</span>
            ) : (
              selectedOrganizations.map((org) => (
                <Badge key={org.id} variant="secondary" className="flex items-center gap-1">
                  {org.name}
                  <span
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={(event) => {
                      event.stopPropagation()
                      onChange(selectedIds.filter((id) => id !== org.id))
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        event.stopPropagation()
                        onChange(selectedIds.filter((id) => id !== org.id))
                      }
                    }}
                  >
                    <X className="h-3 w-3" />
                  </span>
                </Badge>
              ))
            )}
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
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
                onSelect={() => {
                  onChange([])
                  setOpen(false)
                }}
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
}
