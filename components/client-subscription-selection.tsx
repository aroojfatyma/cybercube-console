"use client"

import { useMemo, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { ClientSubscriptionOption } from "@/lib/client-active-subscription"

interface ClientSubscriptionSelectionProps {
  subscriptions: ClientSubscriptionOption[]
  initialSelectedId?: number | null
  isLoading?: boolean
  continueLabel?: string
  onContinue: (subscriptionId: number) => void
}

function formatStatus(status?: string): string | null {
  const normalized = (status ?? "").trim()
  if (!normalized) return null
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase()
}

export function ClientSubscriptionSelection({
  subscriptions,
  initialSelectedId = null,
  isLoading = false,
  continueLabel = "Continue",
  onContinue,
}: ClientSubscriptionSelectionProps) {
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedId)

  const sortedSubscriptions = useMemo(() => {
    return [...subscriptions].sort((a, b) => a.name.localeCompare(b.name))
  }, [subscriptions])

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (subscriptions.length === 0) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        No subscriptions are available for your account.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {sortedSubscriptions.map((sub) => {
          const isSelected = selectedId === sub.id
          const statusLabel = formatStatus(sub.status)
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSelectedId(sub.id)}
              className="text-left"
            >
              <Card
                className={cn(
                  "h-full transition-colors",
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/40"
                    : "border-border/70 hover:border-foreground/30 hover:bg-muted/20",
                )}
              >
                <CardContent className="flex h-full items-start justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-semibold text-foreground">{sub.name}</p>
                    <p className="text-xs text-muted-foreground">ID: {sub.id}</p>
                    {statusLabel ? (
                      <p className="text-xs text-muted-foreground">Status: {statusLabel}</p>
                    ) : null}
                  </div>
                  {isSelected ? (
                    <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                  ) : null}
                </CardContent>
              </Card>
            </button>
          )
        })}
      </div>
      <Button
        className="w-full"
        disabled={selectedId == null}
        onClick={() => {
          if (selectedId != null) onContinue(selectedId)
        }}
      >
        {continueLabel}
      </Button>
    </div>
  )
}
