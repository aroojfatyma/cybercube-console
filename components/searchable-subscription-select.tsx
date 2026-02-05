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

export interface SubscriptionOption {
  id?: string | number
  name?: string
  subscriptionName?: string
  status?: string
}

interface SearchableSubscriptionSelectProps {
  value: string
  onValueChange: (value: string) => void
  subscriptions: SubscriptionOption[]
  isLoading?: boolean
  placeholder?: string
  triggerClassName?: string
  /** Optional: show seat counts in trigger (e.g. "Name — 2/10 seats") */
  selectedSubscription?: SubscriptionOption | null
}

function getSubscriptionName(sub: SubscriptionOption): string {
  return sub.name || sub.subscriptionName || "Unnamed Subscription"
}

function getSubscriptionLabel(sub: SubscriptionOption): string {
  const name = getSubscriptionName(sub)
  const status = (sub.status || "").toLowerCase()
  if (status && status !== "active") {
    return `${name} (${sub.status})`
  }
  return name
}

export function SearchableSubscriptionSelect({
  value,
  onValueChange,
  subscriptions,
  isLoading = false,
  placeholder = "Select subscription",
  triggerClassName,
  selectedSubscription,
}: SearchableSubscriptionSelectProps) {
  const [open, setOpen] = React.useState(false)

  const activeSubs = React.useMemo(
    () => subscriptions.filter((sub) => (sub.status || "").toLowerCase() === "active"),
    [subscriptions]
  )
  const otherSubs = React.useMemo(
    () => subscriptions.filter((sub) => (sub.status || "").toLowerCase() !== "active"),
    [subscriptions]
  )
  const sortedSubscriptions = React.useMemo(
    () => [...activeSubs, ...otherSubs],
    [activeSubs, otherSubs]
  )

  const displayValue = value
    ? getSubscriptionLabel(sortedSubscriptions.find((s) => (s.name || s.subscriptionName) === value) || { name: value })
    : null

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
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <span className="text-muted-foreground">Loading subscriptions...</span>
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
          <CommandInput placeholder="Search subscriptions..." className="h-9" />
          <CommandList>
            <CommandEmpty>No subscription found.</CommandEmpty>
            <CommandGroup>
              {sortedSubscriptions.map((sub) => {
                const name = sub.name || sub.subscriptionName || ""
                const label = getSubscriptionLabel(sub)
                const isSelected = value === name
                return (
                  <CommandItem
                    key={String(sub.id ?? name)} 
                    value={label}
                    onSelect={() => {
                      onValueChange(name)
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
