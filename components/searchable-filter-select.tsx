"use client"

import { useMemo, useState, type ReactNode } from "react"
import { Check, ChevronsUpDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface SearchableFilterSelectProps {
  value: string
  onChange: (value: string) => void
  options: string[]
  allLabel: string
  searchPlaceholder: string
  emptyMessage: string
  className?: string
  icon?: ReactNode
  label?: string
}

export function SearchableFilterSelect({
  value,
  onChange,
  options,
  allLabel,
  searchPlaceholder,
  emptyMessage,
  className,
  icon,
  label,
}: SearchableFilterSelectProps) {
  const [open, setOpen] = useState(false)

  const dedupedOptions = useMemo(() => Array.from(new Set(options)), [options])
  const selectedLabel = value === "all" ? allLabel : value
  const triggerLabel = value === "all" ? (label ?? selectedLabel) : selectedLabel

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("h-8 min-w-0 justify-between bg-transparent text-xs font-normal", className ?? "w-[9rem]")}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {icon}
            <span className="truncate">{triggerLabel}</span>
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="end">
        <Command shouldFilter>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={allLabel}
                onSelect={() => {
                  onChange("all")
                  setOpen(false)
                }}
                className="justify-between"
              >
                <span className="truncate">{allLabel}</span>
                <Check className={cn("ml-2 h-4 w-4 shrink-0", value === "all" ? "opacity-100" : "opacity-0")} />
              </CommandItem>
              {dedupedOptions.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                  className="justify-between"
                >
                  <span className="truncate">{option}</span>
                  <Check className={cn("ml-2 h-4 w-4 shrink-0", value === option ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
