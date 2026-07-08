"use client"

import { useMemo, useState } from "react"
import { Building2, Check, Loader2, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { ClientSubscriptionOption } from "@/lib/client-active-subscription"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

interface ClientSubscriptionSelectionProps {
  subscriptions: ClientSubscriptionOption[]
  initialSelectedId?: number | null
  isLoading?: boolean
  isEnriching?: boolean
  continueLabel?: string
  onContinue: (subscriptionId: number) => void
}

function formatStatus(status?: string): string | null {
  const normalized = (status ?? "").trim()
  if (!normalized) return null
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase()
}

function statusBadgeClass(status?: string): string {
  const normalized = (status ?? "").toLowerCase()
  if (normalized === "active") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
  }
  if (normalized === "expired" || normalized === "inactive") {
    return "border-destructive/30 bg-destructive/10 text-destructive"
  }
  return "border-border/60 bg-muted/40 text-muted-foreground"
}

function isPlaceholderName(name: string, id: number): boolean {
  return isPlaceholderSubscriptionName(name, id)
}

function SubscriptionSelectionSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-4">
      <div className={cn("grid gap-3", count === 1 ? "grid-cols-1" : "sm:grid-cols-2")}>
        {Array.from({ length: count }, (_, key) => (
          <div
            key={key}
            className="h-[88px] animate-pulse rounded-xl border border-border/40 bg-muted/20"
          />
        ))}
      </div>
      <div className="h-11 animate-pulse rounded-lg bg-muted/30" />
    </div>
  )
}

export function ClientSubscriptionSelection({
  subscriptions,
  initialSelectedId = null,
  isLoading = false,
  isEnriching = false,
  continueLabel = "Continue to console",
  onContinue,
}: ClientSubscriptionSelectionProps) {
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId)
  const [query, setQuery] = useState("")

  const sortedSubscriptions = useMemo(() => {
    return [...subscriptions].sort((a, b) => a.name.localeCompare(b.name))
  }, [subscriptions])

  const filteredSubscriptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return sortedSubscriptions
    return sortedSubscriptions.filter(
      (sub) => sub.name.toLowerCase().includes(q) || String(sub.id).includes(q),
    )
  }, [query, sortedSubscriptions])

  if (isLoading) {
    return <SubscriptionSelectionSkeleton />
  }

  const isResolvingNames =
    isEnriching &&
    subscriptions.length > 0 &&
    subscriptions.every((sub) => isPlaceholderName(sub.name, sub.id))

  if (isResolvingNames) {
    return <SubscriptionSelectionSkeleton count={Math.min(subscriptions.length, 4)} />
  }

  if (subscriptions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/60 bg-muted/10 px-6 py-10 text-center">
        <Building2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
        <p className="text-sm font-medium text-foreground">No subscriptions available</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your account is not linked to any subscription yet. Contact your administrator.
        </p>
      </div>
    )
  }

  const showSearch = subscriptions.length > 3

  return (
    <div className="space-y-5">
      {showSearch ? (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or ID…"
            className="h-10 border-border/50 bg-background/50 pl-9"
          />
        </div>
      ) : null}

      <div
        className={cn(
          "grid gap-3",
          filteredSubscriptions.length === 1 ? "grid-cols-1" : "sm:grid-cols-2",
        )}
        role="radiogroup"
        aria-label="Choose a subscription"
      >
        {filteredSubscriptions.map((sub) => {
          const isSelected = selectedId === sub.id
          const statusLabel = formatStatus(sub.status)
          const nameLoading = isEnriching && isPlaceholderName(sub.name, sub.id)

          return (
            <button
              key={sub.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelectedId(sub.id)}
              className="group text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <div
                className={cn(
                  "relative flex h-full min-h-[88px] items-start gap-3 rounded-xl border p-4 transition-all duration-200",
                  isSelected
                    ? "border-primary/70 bg-primary/[0.07] shadow-[0_0_0_1px_hsl(var(--primary)/0.35)]"
                    : "border-border/60 bg-card/50 hover:border-foreground/20 hover:bg-muted/15",
                )}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    isSelected
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-border/50 bg-muted/30 text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  <Building2 className="h-4 w-4" />
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  {nameLoading ? (
                    <div className="h-4 w-3/4 animate-pulse rounded bg-muted/50" />
                  ) : (
                    <p className="truncate text-sm font-semibold text-foreground">{sub.name}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {nameLoading ? (
                      <div className="h-3 w-16 animate-pulse rounded bg-muted/50" />
                    ) : (
                      <span className="text-xs text-muted-foreground">ID {sub.id}</span>
                    )}
                    {statusLabel ? (
                      <Badge
                        variant="outline"
                        className={cn("px-1.5 py-0 text-[10px] font-medium", statusBadgeClass(sub.status))}
                      >
                        {statusLabel}
                      </Badge>
                    ) : null}
                  </div>
                  {sub.organizationNames && sub.organizationNames.length > 0 ? (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {sub.organizationNames.join(" · ")}
                    </p>
                  ) : isEnriching ? (
                    <div className="h-3 w-2/3 animate-pulse rounded bg-muted/50" />
                  ) : (
                    <p className="text-xs text-muted-foreground">No organizations linked</p>
                  )}
                </div>

                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/70 bg-background/80",
                  )}
                  aria-hidden
                >
                  {isSelected ? <Check className="h-3 w-3" /> : null}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {filteredSubscriptions.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">No subscriptions match your search.</p>
      ) : null}

      <div className="space-y-2 border-t border-border/40 pt-4">
        <Button
          className="h-11 w-full font-semibold"
          disabled={selectedId == null}
          onClick={() => {
            if (selectedId != null) onContinue(selectedId)
          }}
        >
          {continueLabel}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Modules, permissions, and credits depend on this choice. Switch anytime from the home page.
        </p>
      </div>
    </div>
  )
}
