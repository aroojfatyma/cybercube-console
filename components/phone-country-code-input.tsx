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
import { CountryFlag } from "@/components/organization/country-flag"
import { cn } from "@/lib/utils"
import {
  buildPhoneCountryCommandValue,
  getPhoneCountryOptions,
  normalizePhoneCountryCode,
  phoneCountryCommandFilter,
  resolvePhoneCountryOption,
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

  const selectedCountry = useMemo(
    () => resolvePhoneCountryOption(countryCode, countryOptions),
    [countryCode, countryOptions],
  )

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
          <div className="flex h-9 shrink-0 items-center gap-1.5 border-r border-input px-2.5 min-w-[8.75rem]">
            {selectedCountry ? (
              <CountryFlag
                country={selectedCountry.countryName}
                code={selectedCountry.countryCode}
                size="sm"
                className="shrink-0"
              />
            ) : null}
            <input
              value={countryCode}
              onChange={(event) => onCountryCodeChange(normalizePhoneCountryCode(event.target.value, true))}
              onFocus={() => {
                cancelClose()
                setOpen(true)
              }}
              onBlur={(event) => {
                const related = event.relatedTarget
                if (
                  related instanceof Element &&
                  related.closest('[data-slot="popover-content"]')
                ) {
                  cancelClose()
                  return
                }
                scheduleClose()
                const normalized = normalizePhoneCountryCode(countryCode)
                const match = resolvePhoneCountryOption(normalized, countryOptions)
                onCountryCodeChange(match?.value ?? normalized)
              }}
              placeholder="+966"
              inputMode="tel"
              aria-label="Phone country code"
              className="h-full min-w-[4.25rem] w-[5rem] shrink-0 bg-transparent text-sm tabular-nums outline-none md:text-sm"
            />
            <button
              type="button"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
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
          className="min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none md:text-sm"
        />
      </div>
      <PopoverContent
        className="w-[min(100vw-2rem,340px)] p-0"
        align="start"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={() => setOpen(false)}
      >
        <Command filter={phoneCountryCommandFilter}>
          <CommandInput
            placeholder="Search country, code, or alias (e.g. UAE, 966, KSA)..."
            onMouseDown={(event) => event.preventDefault()}
          />
          <CommandList className="max-h-[280px]">
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {countryOptions.map((opt) => (
                <CommandItem
                  key={opt.countryCode}
                  value={buildPhoneCountryCommandValue(opt)}
                  keywords={opt.searchKeywords}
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
                  <CountryFlag
                    country={opt.countryName}
                    code={opt.countryCode}
                    size="md"
                    className="mr-2"
                  />
                  <span className="font-medium tabular-nums">{opt.value}</span>
                  <span className="ml-2 truncate text-muted-foreground">{opt.countryName}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
