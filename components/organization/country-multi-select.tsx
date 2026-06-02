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
import { COUNTRIES_SORTED, type Country } from "@/lib/organization-data"
import { CountryFlag } from "@/components/organization/country-flag"
import {
  OrganizationFilterFieldTrigger,
  formatOrganizationFilterValue,
} from "@/components/organization/organization-filter-field-trigger"

export const CountryMultiSelect = memo(function CountryMultiSelect({
  selectedCountries,
  onChange,
  placeholder = "Select countries...",
  filterLabel,
  filterIcon,
  allLabel = "All Countries",
  compact,
}: {
  selectedCountries: string[] // Array of country names
  onChange: (countries: string[]) => void
  placeholder?: string
  filterLabel?: string
  filterIcon?: LucideIcon
  allLabel?: string
  compact?: boolean
}) {
  const filterFieldMode = Boolean(filterLabel && filterIcon)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredCountries = useMemo(
    () => COUNTRIES_SORTED.filter((country) => 
      country.name.toLowerCase().includes(query.toLowerCase())
    ),
    [query],
  )

  const toggleCountry = useCallback(
    (countryName: string) => {
      if (selectedCountries.includes(countryName)) {
        onChange(selectedCountries.filter((name) => name !== countryName))
        return
      }
      onChange([...selectedCountries, countryName])
    },
    [selectedCountries, onChange],
  )

  const selectedCountryObjects = useMemo(
    () => COUNTRIES_SORTED.filter((country) => selectedCountries.includes(country.name)),
    [selectedCountries],
  )

  const handleRemove = useCallback(
    (countryName: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedCountries.filter((name) => name !== countryName))
    },
    [selectedCountries, onChange],
  )

  const displayedCountries = useMemo(() => {
    return selectedCountryObjects.slice(0, 2)
  }, [selectedCountryObjects])

  const remainingCount = useMemo(() => {
    return Math.max(0, selectedCountryObjects.length - 2)
  }, [selectedCountryObjects.length])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {filterFieldMode ? (
          <OrganizationFilterFieldTrigger
            label={filterLabel!}
            value={formatOrganizationFilterValue(selectedCountries, allLabel)}
            icon={filterIcon!}
            compact={compact}
          />
        ) : (
        <Button variant="outline" className="h-9 w-full justify-between gap-2 bg-transparent">
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedCountries.length === 0 ? (
              <span className="text-sm text-muted-foreground">{placeholder}</span>
            ) : (
              <>
                {displayedCountries.map((country) => (
                  <Badge key={country.name} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <CountryFlag country={country.name} code={country.code} size="sm" />
                    <span className="truncate max-w-[120px]">{country.name}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(country.name, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(country.name, event)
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
            placeholder="Search countries..."
          />
          <CommandList className="max-h-[300px]">
            <CommandEmpty>No countries found.</CommandEmpty>
            <CommandGroup>
              {filteredCountries.map((country) => (
                <CommandItem
                  key={country.name}
                  value={country.name}
                  onSelect={() => toggleCountry(country.name)}
                  className="justify-between"
                >
                  <div className="flex items-center gap-2">
                    <CountryFlag country={country.name} code={country.code} size="md" />
                    <span>{country.name}</span>
                  </div>
                  {selectedCountries.includes(country.name) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
