"use client"

import { useState } from "react"
import type { LucideIcon } from "lucide-react"
import { Check } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { OrganizationFilterFieldTrigger } from "@/components/organization/organization-filter-field-trigger"
import { cn } from "@/lib/utils"

type StatusFilterSelectProps = {
  value: string
  onChange: (value: string) => void
  options: readonly string[]
  displayLabels: Record<string, string>
  label?: string
  icon: LucideIcon
  compact?: boolean
}

export function StatusFilterSelect({
  value,
  onChange,
  options,
  displayLabels,
  label = "Status",
  icon,
  compact = true,
}: StatusFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const displayValue = displayLabels[value] ?? value

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <OrganizationFilterFieldTrigger
          label={label}
          value={displayValue}
          icon={icon}
          compact={compact}
        />
      </PopoverTrigger>
      <PopoverContent
        className="min-w-[var(--radix-popover-trigger-width)] w-max p-0"
        align="start"
      >
        <Command>
          <CommandList>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  className="whitespace-nowrap"
                  onSelect={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {displayLabels[option] ?? option}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
