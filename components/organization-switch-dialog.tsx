"use client"

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowRightLeft, Check, CreditCard, Globe, Loader2, Search, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { cn } from "@/lib/utils"
import { fetchCoveringSubscriptionsForOrganization } from "@/lib/org-covering-subscriptions"

export type OrganizationSwitchItem = {
  id: number
  name: string
  domains: string[]
  logoUrl?: string | null
}

export function toOrganizationSwitchItem(org: {
  numericId?: number
  id: string | number
  name: string
  domains?: string[]
  primaryDomain?: string
  logoUrl?: string | null
  logo_url?: string | null
}): OrganizationSwitchItem | null {
  const id = org.numericId ?? Number(org.id)
  if (!Number.isFinite(id)) return null
  const domains = org.domains?.length ? org.domains : org.primaryDomain ? [org.primaryDomain] : []
  const logoUrl = org.logoUrl ?? org.logo_url ?? null
  return { id, name: org.name, domains, logoUrl }
}

function normalizeDomains(org: OrganizationSwitchItem): string[] {
  const list = org.domains.filter((d) => typeof d === "string" && d.trim() !== "")
  return list.length > 0 ? list : []
}

const SelectedOrganizationChip = memo(function SelectedOrganizationChip({
  org,
  onRemove,
}: {
  org: OrganizationSwitchItem
  onRemove: (orgId: number) => void
}) {
  return (
    <div
      className="flex h-14 items-center gap-2 rounded-lg border border-border bg-card px-2.5 shadow-xs"
      title={org.name}
    >
      <OrganizationAvatar organization={org} size="sm" className="shrink-0" />
      <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-tight text-foreground">
        {org.name}
      </span>
      <button
        type="button"
        onClick={() => onRemove(org.id)}
        className="shrink-0 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label={`Remove ${org.name}`}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
})

const OrganizationSwitchRow = memo(function OrganizationSwitchRow({
  org,
  highlighted,
  onToggle,
  showSubscriptionButton = false,
  onOpenSubscription,
}: {
  org: OrganizationSwitchItem
  highlighted: boolean
  onToggle: (orgId: number) => void
  showSubscriptionButton?: boolean
  onOpenSubscription?: () => void
}) {
  const domains = normalizeDomains(org)

  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-colors hover:shadow-sm",
        highlighted
          ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
          : "border-border bg-card hover:bg-accent/40",
      )}
      style={{ contentVisibility: "auto" }}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onToggle(org.id)}
          className="flex min-w-0 flex-1 items-center gap-4 text-left"
        >
          <OrganizationAvatar organization={org} size="md" className="h-12 w-12 text-sm" />
          <div className="min-w-0 flex-1">
            <span className="text-base font-medium text-foreground">{org.name}</span>
            {domains.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {domains.slice(0, 3).map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs font-medium text-foreground"
                  >
                    <Globe className="h-3 w-3 shrink-0 text-muted-foreground" />
                    {d}
                  </span>
                ))}
                {domains.length > 3 && (
                  <span className="text-xs font-medium text-muted-foreground">
                    +{domains.length - 3} more
                  </span>
                )}
              </div>
            )}
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          {showSubscriptionButton && onOpenSubscription ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
              onClick={onOpenSubscription}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Subscription
            </Button>
          ) : null}
          {highlighted ? (
            <Button
              type="button"
              size="sm"
              className="h-8 shrink-0 gap-1.5 px-3 text-xs"
              onClick={() => onToggle(org.id)}
            >
              <Check className="h-3.5 w-3.5" />
              Selected
            </Button>
          ) : (
            <Button type="button" size="sm" className="h-8 shrink-0 px-3 text-xs" onClick={() => onToggle(org.id)}>
              Select
            </Button>
          )}
        </div>
      </div>
    </div>
  )
})

export const OrganizationSwitchDialog = memo(function OrganizationSwitchDialog({
  open,
  onOpenChange,
  organizations,
  selectedIds,
  onChange,
  onRefetch,
  isLoading = false,
  isInternalUser = false,
  onOpenBillingSubscription,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizations: OrganizationSwitchItem[]
  selectedIds: number[]
  onChange: (ids: number[]) => void
  onRefetch?: () => Promise<void>
  isLoading?: boolean
  isInternalUser?: boolean
  onOpenBillingSubscription?: (organizationNumericId: number) => void
}) {
  const [searchTerm, setSearchTerm] = useState("")
  const [isRefetching, setIsRefetching] = useState(false)
  const emptyRefetchAttemptedRef = useRef(false)
  const [orgsWithMultipleSubscriptions, setOrgsWithMultipleSubscriptions] = useState<Set<number>>(
    () => new Set(),
  )

  const showLoading = isLoading || isRefetching

  useEffect(() => {
    if (!open) {
      emptyRefetchAttemptedRef.current = false
      return
    }
    if (organizations.length > 0 || isLoading || !onRefetch) return
    if (emptyRefetchAttemptedRef.current) return

    emptyRefetchAttemptedRef.current = true
    let cancelled = false
    setIsRefetching(true)
    void onRefetch()
      .catch((err) => console.warn("Failed to refetch organizations:", err))
      .finally(() => {
        if (!cancelled) setIsRefetching(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, organizations.length, onRefetch, isLoading])

  useEffect(() => {
    if (!open) {
      setSearchTerm("")
      setOrgsWithMultipleSubscriptions(new Set())
    }
  }, [open])

  // Allow one more empty-state retry after a subscription-scoped reload finishes.
  useEffect(() => {
    if (open && isLoading) {
      emptyRefetchAttemptedRef.current = false
    }
  }, [open, isLoading])

  const selectedIdsKey = useMemo(() => selectedIds.join(","), [selectedIds])

  useEffect(() => {
    if (!open || !isInternalUser || selectedIds.length === 0) {
      setOrgsWithMultipleSubscriptions(new Set())
      return
    }
    let cancelled = false
    void (async () => {
      const results = await Promise.all(
        selectedIds.map(async (orgId) => {
          const subs = await fetchCoveringSubscriptionsForOrganization(orgId)
          return { orgId, hasMultiple: subs.length > 1 }
        }),
      )
      if (cancelled) return
      const next = new Set<number>()
      for (const { orgId, hasMultiple } of results) {
        if (hasMultiple) next.add(orgId)
      }
      setOrgsWithMultipleSubscriptions(next)
    })()
    return () => {
      cancelled = true
    }
  }, [open, isInternalUser, selectedIdsKey, selectedIds])

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return organizations
    return organizations.filter((org) => {
      if (org.name.toLowerCase().includes(q)) return true
      return normalizeDomains(org).some((d) => d.toLowerCase().includes(q))
    })
  }, [organizations, searchTerm])

  const allSelectedOrgs = useMemo(() => {
    if (selectedIds.length === 0) return [] as OrganizationSwitchItem[]
    const byId = new Map(organizations.map((o) => [o.id, o]))
    const selected: OrganizationSwitchItem[] = []
    for (const id of selectedIds) {
      const o = byId.get(id)
      if (o) selected.push(o)
    }
    return selected
  }, [organizations, selectedIds])

  const selectAll = useCallback(() => {
    onChange([])
  }, [onChange])

  const removeOrg = useCallback(
    (orgId: number) => {
      onChange(selectedIds.filter((id) => id !== orgId))
    },
    [selectedIds, onChange],
  )

  const toggleOrg = useCallback(
    (orgId: number) => {
      if (selectedIds.length === 0) {
        onChange([orgId])
        return
      }
      if (selectedIds.includes(orgId)) {
        onChange(selectedIds.filter((id) => id !== orgId))
        return
      }
      onChange([...selectedIds, orgId])
    },
    [selectedIds, onChange],
  )

  const isAllScope = selectedIds.length === 0
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const canOpenBillingSubscription =
    isInternalUser && onOpenBillingSubscription != null && selectedIds.length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className={cn(
          "flex max-h-[90vh] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl",
        )}
      >
        <DialogHeader className="border-b border-border bg-muted/30 px-6 py-4 text-left">
          <DialogTitle className="flex items-center gap-3 pr-8 text-lg font-semibold text-foreground">
            <ArrowRightLeft className="h-5 w-5 shrink-0 text-primary" />
            Switch organization
          </DialogTitle>
          <DialogDescription className="text-left text-muted-foreground">
            Choose which organizations to include. Empty selection means all organizations available to you.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto px-6 py-4">
          {!isAllScope && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  Selected organizations ({allSelectedOrgs.length})
                </p>
                <button
                  type="button"
                  onClick={selectAll}
                  className="shrink-0 text-xs font-medium text-primary transition-colors hover:text-primary/80"
                >
                  Clear all
                </button>
              </div>
              <div className="max-h-44 grid grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                {allSelectedOrgs.map((org) => (
                  <SelectedOrganizationChip key={org.id} org={org} onRemove={removeOrg} />
                ))}
              </div>
            </div>
          )}

          <div className="relative flex items-center rounded-md border border-input bg-background px-3 shadow-xs">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search organizations or domains..."
              className="h-10 border-0 bg-transparent pr-8 shadow-none focus-visible:ring-0"
            />
            {searchTerm.trim() !== "" && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid max-h-[min(400px,50vh)] gap-3 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={selectAll}
              className={cn(
                "rounded-lg border p-4 text-left transition-colors hover:shadow-sm",
                isAllScope
                  ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                  : "border-border bg-card hover:bg-accent/40",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-medium text-foreground">All organizations</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Include every organization available to you
                  </p>
                </div>
                {isAllScope && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15">
                    <Check className="h-5 w-5 text-primary" />
                  </div>
                )}
              </div>
            </button>

            {showLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" />
                <p className="text-sm">Loading organizations...</p>
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {searchTerm.trim() ? "No organizations found matching your search" : "No organizations available"}
              </p>
            ) : (
              filtered.map((org) => (
                <OrganizationSwitchRow
                  key={org.id}
                  org={org}
                  highlighted={!isAllScope && selectedIdSet.has(org.id)}
                  onToggle={toggleOrg}
                  showSubscriptionButton={
                    canOpenBillingSubscription && orgsWithMultipleSubscriptions.has(org.id)
                  }
                  onOpenSubscription={
                    canOpenBillingSubscription && orgsWithMultipleSubscriptions.has(org.id)
                      ? () => onOpenBillingSubscription?.(org.id)
                      : undefined
                  }
                />
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
})
