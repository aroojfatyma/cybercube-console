"use client"

import { memo, useCallback, useEffect, useMemo, useState } from "react"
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
import { Check, ChevronDown, Loader2, X } from "lucide-react"

export const StringMultiSelect = memo(function StringMultiSelect({
  selectedValues,
  onChange,
  options,
  getColor,
  placeholder,
  searchPlaceholder,
  emptyMessage = "No options found.",
  loading = false,
  loadingMessage = "Loading options...",
  disabled = false,
  selectionDisplay = "badges",
  selectedCountLabel = "selected",
  triggerClassName,
  onSearchChange,
}: {
  selectedValues: string[]
  onChange: (values: string[]) => void
  options: string[]
  getColor?: (value: string) => string | undefined
  placeholder: string
  searchPlaceholder: string
  emptyMessage?: string
  loading?: boolean
  loadingMessage?: string
  disabled?: boolean
  selectionDisplay?: "badges" | "count" | "first-or-count"
  selectedCountLabel?: string
  triggerClassName?: string
  onSearchChange?: (query: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  useEffect(() => {
    if (open) onSearchChange?.(query)
  }, [open, query, onSearchChange])

  const filteredOptions = useMemo(
    () => options.filter((option) => option.toLowerCase().includes(query.toLowerCase())),
    [options, query]
  )

  const toggleValue = useCallback(
    (value: string) => {
      if (selectedValues.includes(value)) {
        onChange(selectedValues.filter((current) => current !== value))
        return
      }
      onChange([...selectedValues, value])
    },
    [selectedValues, onChange]
  )

  const handleRemove = useCallback(
    (value: string, event: React.MouseEvent | React.KeyboardEvent) => {
      event.stopPropagation()
      onChange(selectedValues.filter((current) => current !== value))
    },
    [selectedValues, onChange]
  )

  const displayedValues = useMemo(() => selectedValues.slice(0, 2), [selectedValues])
  const remainingCount = Math.max(0, selectedValues.length - 2)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={`h-9 w-full min-w-0 justify-between gap-2 bg-transparent ${triggerClassName ?? ""}`}
          disabled={disabled}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
            {selectedValues.length === 0 ? (
              <span className="truncate text-sm text-muted-foreground">
                {loading ? loadingMessage : placeholder}
              </span>
            ) : selectionDisplay === "count" ? (
              <span className="truncate text-xs font-normal text-muted-foreground">
                {selectedValues.length} {selectedCountLabel}
              </span>
            ) : selectionDisplay === "first-or-count" ? (
              selectedValues.length === 1 ? (
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: getColor?.(selectedValues[0]) || "currentColor" }}
                  />
                  <span className="truncate text-sm">{selectedValues[0]}</span>
                </span>
              ) : (
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {selectedValues.length} {selectedCountLabel}
                </span>
              )
            ) : (
              <>
                {displayedValues.map((value) => (
                  <Badge key={value} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: getColor?.(value) || "currentColor" }}
                    />
                    <span className="truncate max-w-[120px]">{value}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer text-muted-foreground hover:text-foreground flex-shrink-0"
                      onClick={(event) => handleRemove(value, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          handleRemove(value, event)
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
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[400px] p-2">
        <Command>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={searchPlaceholder}
          />
          <CommandList className="max-h-[300px]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{loadingMessage}</span>
              </div>
            ) : (
              <CommandEmpty>{emptyMessage}</CommandEmpty>
            )}
            <CommandGroup>
              {!loading && filteredOptions.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => toggleValue(option)}
                  className="justify-between"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: getColor?.(option) || "currentColor" }}
                    />
                    <span>{option}</span>
                  </span>
                  {selectedValues.includes(option) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
