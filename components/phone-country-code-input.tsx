"use client"

import { useMemo, useRef, useState } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import {
  getPhoneCountryOptions,
  normalizePhoneCountryCode,
  type PhoneCountryOption,
} from "@/lib/phone-utils"

type PhoneNumberFieldProps = {
  countryCode: string
  phoneNumber: string
  onCountryCodeChange: (value: string) => void
  onPhoneNumberChange: (value: string) => void
  options?: PhoneCountryOption[]
  className?: string
  phonePlaceholder?: string
}

export function PhoneNumberField({
  countryCode,
  phoneNumber,
  onCountryCodeChange,
  onPhoneNumberChange,
  options,
  className,
  phonePlaceholder = "555 012 1000",
}: PhoneNumberFieldProps) {
  const [open, setOpen] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countryOptions = useMemo(() => options ?? getPhoneCountryOptions(), [options])

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => setOpen(false), 180)
  }

  const cancelClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        className={cn(
          "flex h-9 w-full max-w-md overflow-hidden rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow]",
          "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30",
          className,
        )}
      >
        <PopoverAnchor asChild>
          <div className="relative flex shrink-0 items-center border-r border-input">
            <input
              value={countryCode}
              onChange={(event) => onCountryCodeChange(normalizePhoneCountryCode(event.target.value, true))}
              onFocus={() => {
                cancelClose()
                setOpen(true)
              }}
              onBlur={() => {
                scheduleClose()
                onCountryCodeChange(normalizePhoneCountryCode(countryCode))
              }}
              placeholder="+1"
              inputMode="tel"
              aria-label="Phone country code"
              className="h-full w-[4.25rem] bg-transparent px-3 text-sm outline-none md:text-sm"
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex w-7 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Browse country codes"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setOpen((prev) => !prev)}
            >
              <ChevronsUpDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </PopoverAnchor>
        <input
          value={phoneNumber}
          onChange={(event) => onPhoneNumberChange(event.target.value)}
          placeholder={phonePlaceholder}
          inputMode="tel"
          aria-label="Phone number"
          className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none md:text-sm"
        />
      </div>
      <PopoverContent
        className="w-[220px] p-0"
        align="start"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={() => setOpen(false)}
      >
        <Command>
          <CommandInput placeholder="Search code..." />
          <CommandList className="max-h-[280px]">
            <CommandEmpty>No code found.</CommandEmpty>
            <CommandGroup>
              {countryOptions.map((opt) => (
                <CommandItem
                  key={`${opt.countryCode}-${opt.value}`}
                  value={`${opt.value} ${opt.countryCode}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onSelect={() => {
                    onCountryCodeChange(opt.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4 shrink-0",
                      countryCode === opt.value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {opt.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
