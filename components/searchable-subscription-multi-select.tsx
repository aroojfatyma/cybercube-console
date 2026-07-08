"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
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
import type { SubscriptionOption } from "@/components/searchable-subscription-select"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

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
  if (status && status !== "active" && status !== "poc") {
    return `${name} (${sub.status})`
  }
  return name
}

function normalizeSubscriptionId(sub: SubscriptionOption): string | null {
  const raw = sub.id
  if (raw == null || raw === "" || raw === "N/A") return null
  return String(raw)
}

interface SearchableSubscriptionMultiSelectProps {
  selectedIds: Array<string | number>
  onSelectedIdsChange: (ids: Array<string | number>) => void
  activeId?: string | number | null
  onActiveIdChange?: (id: string | number | null) => void
  subscriptions: SubscriptionOption[]
  isLoading?: boolean
  placeholder?: string
  inDialog?: boolean
  portalContainer?: HTMLElement | null
  lockedIds?: Array<string | number>
}

export function SearchableSubscriptionMultiSelect({
  selectedIds,
  onSelectedIdsChange,
  activeId = null,
  onActiveIdChange,
  subscriptions,
  isLoading = false,
  placeholder = "Select subscriptions",
  inDialog = false,
  portalContainer = null,
  lockedIds = [],
}: SearchableSubscriptionMultiSelectProps) {
  const [open, setOpen] = React.useState(false)

  const uniqueSubscriptions = React.useMemo(() => {
    const seen = new Set<string>()
    return subscriptions.filter((sub) => {
      const id = normalizeSubscriptionId(sub)
      if (!id || seen.has(id)) return false
      seen.add(id)
      return true
    })
  }, [subscriptions])

  const inviteableSubs = React.useMemo(
    () =>
      uniqueSubscriptions.filter((sub) => {
        const s = (sub.status || "").toLowerCase()
        return s === "active" || s === "poc"
      }),
    [uniqueSubscriptions],
  )
  const otherSubs = React.useMemo(
    () =>
      uniqueSubscriptions.filter((sub) => {
        const s = (sub.status || "").toLowerCase()
        return s !== "active" && s !== "poc"
      }),
    [uniqueSubscriptions],
  )
  const sortedSubscriptions = React.useMemo(
    () => [...inviteableSubs, ...otherSubs],
    [inviteableSubs, otherSubs],
  )

  const lockedIdSet = React.useMemo(
    () => new Set(lockedIds.map((id) => String(id))),
    [lockedIds],
  )

  const selectedIdSet = React.useMemo(
    () => new Set(selectedIds.map((id) => String(id))),
    [selectedIds],
  )

  const selectedSubscriptions = React.useMemo(
    () =>
      sortedSubscriptions.filter((sub) => {
        const id = normalizeSubscriptionId(sub)
        return id != null && selectedIdSet.has(id)
      }),
    [sortedSubscriptions, selectedIdSet],
  )

  const toggleSubscription = (sub: SubscriptionOption) => {
    const id = normalizeSubscriptionId(sub)
    if (!id) return
    const isSelected = selectedIdSet.has(id)
    if (isSelected) {
      if (lockedIdSet.has(id)) return
      const next = selectedIds.filter((v) => String(v) !== id)
      onSelectedIdsChange(next)
      if (onActiveIdChange && String(activeId) === id) {
        onActiveIdChange(next[0] ?? null)
      }
      return
    }
    const next = [...selectedIds, sub.id ?? id]
    onSelectedIdsChange(next)
    if (onActiveIdChange) {
      onActiveIdChange(sub.id ?? id)
    }
  }

  const removeSubscription = (id: string | number) => {
    const key = String(id)
    if (lockedIdSet.has(key)) return
    const next = selectedIds.filter((v) => String(v) !== key)
    onSelectedIdsChange(next)
    if (onActiveIdChange && String(activeId) === key) {
      onActiveIdChange(next[0] ?? null)
    }
  }

  const triggerLabel =
    selectedSubscriptions.length === 0
      ? placeholder
      : `${selectedSubscriptions.length} subscription${selectedSubscriptions.length === 1 ? "" : "s"} selected`

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-9 w-full justify-between border-input bg-transparent font-normal shadow-xs"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <span className="text-muted-foreground">Loading subscriptions...</span>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-50" />
              </>
            ) : (
              <>
                <span
                  className={cn(
                    "truncate",
                    selectedSubscriptions.length === 0 && "text-muted-foreground",
                  )}
                >
                  {triggerLabel}
                </span>
                <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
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
          <Command className="flex flex-col overflow-hidden" shouldFilter>
            <CommandInput placeholder="Search subscriptions..." className="h-9 shrink-0" />
            <CommandList
              className="max-h-[min(300px,50vh)] min-h-0 shrink overflow-y-auto overscroll-contain"
              onWheel={inDialog ? (event) => event.stopPropagation() : undefined}
            >
              <CommandEmpty>No subscription found.</CommandEmpty>
              <CommandGroup>
                {sortedSubscriptions.map((sub) => {
                  const id = normalizeSubscriptionId(sub)
                  if (!id) return null
                  const rawName = sub.name || sub.subscriptionName || ""
                  const numericId = Number(id)
                  const nameLoading = isPlaceholderSubscriptionName(
                    rawName,
                    Number.isFinite(numericId) ? numericId : undefined,
                  )
                  const label = nameLoading ? "" : getSubscriptionLabel(sub)
                  const isSelected = selectedIdSet.has(id)
                  const isLocked = lockedIdSet.has(id)
                  return (
                    <CommandItem
                      key={id}
                      value={label || `subscription-${id}`}
                      onSelect={() => {
                        if (isSelected && isLocked) return
                        toggleSubscription(sub)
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

      {selectedSubscriptions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selectedSubscriptions.map((sub) => {
            const id = normalizeSubscriptionId(sub)
            if (!id) return null
            const isActive = activeId != null && String(activeId) === id
            const isLocked = lockedIdSet.has(id)
            const rawName = sub.name || sub.subscriptionName || ""
            const numericId = Number(id)
            const nameLoading = isPlaceholderSubscriptionName(
              rawName,
              Number.isFinite(numericId) ? numericId : undefined,
            )
            const displayName = nameLoading ? "" : getSubscriptionName(sub)
            return (
              <Badge
                key={id}
                variant={isActive ? "default" : "outline"}
                className="gap-1 pr-1"
              >
                <button
                  type="button"
                  className="max-w-[12rem] truncate text-left"
                  onClick={() => onActiveIdChange?.(sub.id ?? id)}
                >
                  {nameLoading ? <Skeleton className="h-3.5 w-20" /> : displayName}
                </button>
                {!isLocked ? (
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-muted"
                    aria-label={nameLoading ? "Remove subscription" : `Remove ${displayName}`}
                    onClick={() => removeSubscription(sub.id ?? id)}
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </Badge>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
