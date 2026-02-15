"use client"

import * as React from "react"
import { Check, ChevronDown, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface OrganizationOption {
  id?: string | number
  name?: string
}

interface SearchableOrganizationSelectProps {
  value: string
  onValueChange: (value: string) => void
  organizations: OrganizationOption[]
  isLoading?: boolean
  disabled?: boolean
  placeholder?: string
  triggerClassName?: string
  /** Use "id" when value is org id (e.g. threats-hub), "name" when value is org name (e.g. identifiers) */
  valueBy?: "id" | "name"
  /** Optional first option (e.g. "All organizations") shown at top of list */
  leadingOption?: { value: string; label: string }
}

function getOrgName(org: OrganizationOption): string {
  return org.name ?? "Unnamed Organization"
}

function getOrgId(org: OrganizationOption): string {
  return org.id != null ? String(org.id) : ""
}

export function SearchableOrganizationSelect({
  value,
  onValueChange,
  organizations,
  isLoading = false,
  disabled = false,
  placeholder = "Select organization",
  triggerClassName,
  valueBy = "name",
  leadingOption,
}: SearchableOrganizationSelectProps) {
  const [open, setOpen] = React.useState(false)

  const displayValue = React.useMemo(() => {
    if (!value) return null
    if (leadingOption && leadingOption.value === value) return leadingOption.label
    const org = organizations.find(
      (o) => (valueBy === "id" ? getOrgId(o) === value : getOrgName(o) === value)
    )
    return org ? getOrgName(org) : value
  }, [value, organizations, valueBy, leadingOption])

  const getItemValue = (org: OrganizationOption) =>
    valueBy === "id" ? getOrgId(org) : getOrgName(org)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between font-normal h-9 border-input bg-transparent shadow-xs data-[placeholder]:text-muted-foreground",
            triggerClassName
          )}
          disabled={disabled || isLoading || (organizations.length === 0 && !leadingOption)}
        >
          {isLoading ? (
            <>
              <span className="text-muted-foreground">Loading organizations...</span>
              <Loader2 className="h-4 w-4 shrink-0 opacity-50 animate-spin" />
            </>
          ) : displayValue ? (
            <>
              <span className="truncate">{displayValue}</span>
              <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
            </>
          ) : (
            <>
              <span className="text-muted-foreground">{placeholder}</span>
              <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={true}>
          <CommandInput placeholder="Search organizations..." className="h-9" />
          <CommandList>
            <CommandEmpty>No organization found.</CommandEmpty>
            <CommandGroup>
              {leadingOption && (
                <CommandItem
                  key={leadingOption.value}
                  value={leadingOption.label}
                  onSelect={() => {
                    onValueChange(leadingOption.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn("mr-2 h-4 w-4", value === leadingOption.value ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">{leadingOption.label}</span>
                </CommandItem>
              )}
              {organizations.map((org, index) => {
                const itemValue = getItemValue(org)
                const label = getOrgName(org)
                const isSelected = value === itemValue
                return (
                  <CommandItem
                    key={getOrgId(org) || label || index}
                    value={label}
                    onSelect={() => {
                      onValueChange(itemValue)
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={cn("mr-2 h-4 w-4", isSelected ? "opacity-100" : "opacity-0")}
                    />
                    <span className="truncate">{label}</span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
