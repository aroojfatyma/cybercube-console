"use client"

import { Fragment } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

export type SubscriptionNameSource = {
  id?: string | number
  name?: string
  subscriptionName?: string
}

function resolveSubscriptionName(
  sub: SubscriptionNameSource | undefined,
  scopeId: string | number,
  catalogEmpty: boolean,
): { loading: boolean; name: string } {
  const raw = sub?.name || sub?.subscriptionName || ""
  const numericId = Number(scopeId)
  const id = Number.isFinite(numericId) ? numericId : undefined
  if (!sub) {
    // Catalog still loading — keep skeleton. Once loaded, show a fallback so
    // multi-membership rows stay visible even if one id is missing from the list.
    if (catalogEmpty) {
      return { loading: true, name: "" }
    }
    if (id != null && Number.isInteger(id) && id >= 1) {
      return { loading: false, name: `Subscription #${id}` }
    }
    return { loading: false, name: "Unnamed Subscription" }
  }
  if (isPlaceholderSubscriptionName(raw, id)) {
    return { loading: true, name: "" }
  }
  return { loading: false, name: raw || "Unnamed Subscription" }
}

export function SubscriptionNamesDisplay({
  scopeIds,
  subscriptions,
  className,
  emptyLabel = "—",
  skeletonClassName = "h-4 w-32",
}: {
  scopeIds: Array<string | number>
  subscriptions: SubscriptionNameSource[]
  className?: string
  emptyLabel?: string
  skeletonClassName?: string
}) {
  if (scopeIds.length === 0) {
    return <span className={className}>{emptyLabel}</span>
  }

  const catalogEmpty = subscriptions.length === 0
  const items = scopeIds.map((scopeId) => {
    const sub = subscriptions.find((s) => String(s.id) === String(scopeId))
    return resolveSubscriptionName(sub, scopeId, catalogEmpty)
  })

  if (items.every((item) => item.loading)) {
    return <Skeleton className={cn(skeletonClassName, className)} />
  }

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-1", className)}>
      {items.map((item, index) => (
        <Fragment key={`${String(scopeIds[index])}-${index}`}>
          {index > 0 ? <span>,</span> : null}
          {item.loading ? (
            <Skeleton className="inline-block h-4 w-24 align-middle" />
          ) : (
            <span>{item.name}</span>
          )}
        </Fragment>
      ))}
    </span>
  )
}

type UserSubscriptionSource = {
  scopeId?: number | null
  subscription?: string
  subscriptionMemberships?: Array<{ scopeId: number }>
}

export function UserSubscriptionNamesDisplay({
  user,
  subscriptions,
  className,
  emptyLabel = "N/A",
}: {
  user: UserSubscriptionSource
  subscriptions: SubscriptionNameSource[]
  className?: string
  emptyLabel?: string
}) {
  const memberships = user.subscriptionMemberships ?? []
  const scopeIds =
    memberships.length > 0
      ? memberships.map((m) => m.scopeId)
      : user.scopeId != null
        ? [user.scopeId]
        : []

  if (scopeIds.length === 0) {
    const fallback = user.subscription?.trim()
    if (!fallback || fallback === "N/A") {
      return <span className={className}>{emptyLabel}</span>
    }
    if (isPlaceholderSubscriptionName(fallback)) {
      return <Skeleton className={cn("h-4 w-32", className)} />
    }
    return <span className={className}>{fallback}</span>
  }

  return (
    <SubscriptionNamesDisplay
      scopeIds={scopeIds}
      subscriptions={subscriptions}
      className={className}
      emptyLabel={emptyLabel}
    />
  )
}
