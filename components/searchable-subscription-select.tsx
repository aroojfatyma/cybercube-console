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
import { Skeleton } from "@/components/ui/skeleton"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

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
  /** Use when rendered inside a scroll-locked dialog so the list remains scrollable */
  inDialog?: boolean
  /** Portal into this element (e.g. dialog content) so the list opens above the modal layer */
  portalContainer?: HTMLElement | null
}

function getSubscriptionName(sub: SubscriptionOption): string {
  const raw = sub.name || sub.subscriptionName || ""
  const id = typeof sub.id === "number" ? sub.id : Number(sub.id)
  if (isPlaceholderSubscriptionName(raw, Number.isFinite(id) ? id : undefined)) {
    return ""
  }
  return raw || "Unnamed Subscription"
}

function getSubscriptionLabel(sub: SubscriptionOption): string {
  const name = getSubscriptionName(sub)
  const status = (sub.status || "").toLowerCase()
  // Show status suffix for non-active (active and POC are "inviteable" and don't need suffix for clarity)
  if (status && status !== "active" && status !== "poc") {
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
  inDialog = false,
  portalContainer = null,
}: SearchableSubscriptionSelectProps) {
  const [open, setOpen] = React.useState(false)

  // Deduplicate by id so the same subscription never appears twice
  const uniqueSubscriptions = React.useMemo(() => {
    const seen = new Set<string | number>()
    return subscriptions.filter((sub) => {
      const id = sub.id ?? sub.name ?? sub.subscriptionName ?? ""
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
  }, [subscriptions])

  // Active and POC subscriptions first (both allow inviting users), then others
  const inviteableSubs = React.useMemo(
    () =>
      uniqueSubscriptions.filter((sub) => {
        const s = (sub.status || "").toLowerCase()
        return s === "active" || s === "poc"
      }),
    [uniqueSubscriptions]
  )
  const otherSubs = React.useMemo(
    () =>
      uniqueSubscriptions.filter((sub) => {
        const s = (sub.status || "").toLowerCase()
        return s !== "active" && s !== "poc"
      }),
    [uniqueSubscriptions]
  )
  const sortedSubscriptions = React.useMemo(
    () => [...inviteableSubs, ...otherSubs],
    [inviteableSubs, otherSubs]
  )

  const displayValue = value
    ? getSubscriptionLabel(sortedSubscriptions.find((s) => (s.name || s.subscriptionName) === value) || { name: value })
    : null

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        <Button
          type="button"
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
          ) : value && isPlaceholderSubscriptionName(value) ? (
            <>
              <Skeleton className="h-4 w-32" />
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
      <PopoverContent
        container={inDialog ? portalContainer : undefined}
        className={cn(
          "w-[var(--radix-popover-trigger-width)] max-h-[min(400px,70vh)] flex flex-col overflow-hidden p-0",
          inDialog && "z-[250] pointer-events-auto",
        )}
        align="start"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <Command className="flex flex-col overflow-hidden" shouldFilter={true}>
          <CommandInput placeholder="Search subscriptions..." className="h-9 shrink-0" />
          <CommandList
            className="max-h-[min(300px,50vh)] min-h-0 shrink overflow-y-auto overscroll-contain"
            onWheel={inDialog ? (event) => event.stopPropagation() : undefined}
          >
            <CommandEmpty>No subscription found.</CommandEmpty>
            <CommandGroup>
              {sortedSubscriptions.map((sub) => {
                const name = sub.name || sub.subscriptionName || ""
                const id = typeof sub.id === "number" ? sub.id : Number(sub.id)
                const nameLoading = isPlaceholderSubscriptionName(
                  name,
                  Number.isFinite(id) ? id : undefined,
                )
                const label = nameLoading ? "" : getSubscriptionLabel(sub)
                const isSelected = value === name
                return (
                  <CommandItem
                    key={String(sub.id ?? name)} 
                    value={label || `subscription-${String(sub.id ?? name)}`}
                    onSelect={() => {
                      onValueChange(name)
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={cn("mr-2 h-4 w-4", isSelected ? "opacity-100" : "opacity-0")}
                    />
                    {nameLoading ? (
                      <Skeleton className="h-4 w-36" />
                    ) : (
                      <span className="truncate">{label}</span>
                    )}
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
