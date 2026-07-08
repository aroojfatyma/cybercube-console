"use client"

import { useEffect, useRef, useState } from "react"
import { CreditCard } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"
import type { OrgCoveringSubscription } from "@/lib/org-covering-subscriptions"

export type CreditBillingSubscriptionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizationName?: string | null
  subscriptions: OrgCoveringSubscription[]
  title?: string
  description?: string
  continueLabel?: string
  /** Pre-select when opening (e.g. current billing subscription for the org). */
  initialSubscriptionId?: number | null
  onConfirm: (subscriptionId: number | null) => void
}

export function CreditBillingSubscriptionDialog({
  open,
  onOpenChange,
  organizationName,
  subscriptions,
  title = "Select subscription",
  description,
  continueLabel = "Continue",
  initialSubscriptionId = null,
  onConfirm,
}: CreditBillingSubscriptionDialogProps) {
  const [pickedId, setPickedId] = useState<number | null>(null)
  const initialSubscriptionIdRef = useRef(initialSubscriptionId)
  initialSubscriptionIdRef.current = initialSubscriptionId

  useEffect(() => {
    if (!open) {
      setPickedId(null)
      return
    }
    if (subscriptions.length === 1) {
      setPickedId(subscriptions[0].id)
      return
    }
    const initialId = initialSubscriptionIdRef.current ?? null
    if (initialId != null && subscriptions.some((sub) => sub.id === initialId)) {
      setPickedId(initialId)
    } else {
      setPickedId(null)
    }
  }, [open, subscriptions])

  const resolvedDescription =
    description ??
    (organizationName
      ? `${organizationName} is linked to multiple subscriptions. Choose which subscription’s credits to use for actions in this session.`
      : "This organization is linked to multiple subscriptions. Choose which subscription’s credits to use.")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" showCloseButton>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
          <DialogDescription>{resolvedDescription}</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[min(360px,50vh)] gap-2 overflow-y-auto pr-1">
          {subscriptions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No subscriptions found for this organization. Check Global Settings or try again later.
            </p>
          ) : null}
          {subscriptions.map((sub) => {
            const selected = pickedId === sub.id
            const nameLoading = isPlaceholderSubscriptionName(sub.name, sub.id)
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setPickedId(sub.id)}
                className={cn(
                  "rounded-lg border p-4 text-left transition-colors hover:bg-accent/40",
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                    : "border-border bg-card",
                )}
              >
                {nameLoading ? (
                  <Skeleton className="h-5 w-40" />
                ) : (
                  <p className="font-medium text-foreground">{sub.name}</p>
                )}
                {(sub.status || (sub.platformAccess?.length ?? 0) > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sub.status ? (
                      <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium">
                        {sub.status}
                      </span>
                    ) : null}
                    {sub.platformAccess?.map((p) => (
                      <span
                        key={p}
                        className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onConfirm(null)
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (pickedId == null) return
              onConfirm(pickedId)
            }}
            disabled={pickedId == null}
          >
            {continueLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
