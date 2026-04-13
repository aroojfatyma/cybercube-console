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
import { Check, ChevronDown, Loader2, X } from "lucide-react"

export const StringMultiSelect = memo(function StringMultiSelect({
  selectedValues,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage = "No options found.",
  loading = false,
  loadingMessage = "Loading options...",
  disabled = false,
}: {
  selectedValues: string[]
  onChange: (values: string[]) => void
  options: string[]
  placeholder: string
  searchPlaceholder: string
  emptyMessage?: string
  loading?: boolean
  loadingMessage?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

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
          className="h-9 w-full justify-between gap-2 bg-transparent"
          disabled={disabled}
        >
          <div className="flex flex-1 items-center gap-1 overflow-hidden">
            {selectedValues.length === 0 ? (
              <span className="text-sm text-muted-foreground">
                {loading ? loadingMessage : placeholder}
              </span>
            ) : (
              <>
                {displayedValues.map((value) => (
                  <Badge key={value} variant="secondary" className="flex items-center gap-1 flex-shrink-0">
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
                  <span>{option}</span>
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
