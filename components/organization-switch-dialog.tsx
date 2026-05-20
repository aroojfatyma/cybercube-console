"use client"

import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { ArrowRightLeft, Check, CreditCard, Globe, RotateCcw, Search } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { fetchCoveringSubscriptionsForOrganization } from "@/lib/org-covering-subscriptions"
export type OrganizationSwitchItem = {
  id: number
  name: string
  domains: string[]
}

const AVATAR_VARIANTS = [
  "bg-primary text-primary-foreground",
  "bg-sky-600 text-white dark:bg-sky-500",
  "bg-violet-600 text-white dark:bg-violet-500",
  "bg-emerald-600 text-white dark:bg-emerald-500",
  "bg-amber-600 text-white dark:bg-amber-500",
] as const

function getOrganizationInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function getAvatarVariantClass(name: string): string {
  const hash = name.split("").reduce((a, b) => {
    a = (a << 5) - a + b.charCodeAt(0)
    return a & a
  }, 0)
  return AVATAR_VARIANTS[Math.abs(hash) % AVATAR_VARIANTS.length]
}

function normalizeDomains(org: OrganizationSwitchItem): string[] {
  const list = org.domains.filter((d) => typeof d === "string" && d.trim() !== "")
  return list.length > 0 ? list : []
}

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
          <div className="relative shrink-0">
            {highlighted && (
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-background bg-primary" />
            )}
            <div
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold",
                getAvatarVariantClass(org.name),
              )}
            >
              {getOrganizationInitials(org.name)}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-base font-medium text-foreground">{org.name}</span>
              {highlighted && (
                <span className="text-xs font-medium text-primary">Selected</span>
              )}
            </div>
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
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15">
              <Check className="h-5 w-5 text-primary" />
            </div>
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
  isInternalUser = false,
  onOpenBillingSubscription,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  organizations: OrganizationSwitchItem[]
  selectedIds: number[]
  onChange: (ids: number[]) => void
  onRefetch?: () => Promise<void>
  isInternalUser?: boolean
  onOpenBillingSubscription?: (organizationNumericId: number) => void
}) {
  const [searchTerm, setSearchTerm] = useState("")
  const [orgsWithMultipleSubscriptions, setOrgsWithMultipleSubscriptions] = useState<Set<number>>(
    () => new Set(),
  )

  useEffect(() => {
    if (open && onRefetch && organizations.length === 0) {
      void onRefetch().catch((err) => console.warn("Failed to refetch organizations:", err))
    }
  }, [open, organizations.length, onRefetch])

  useEffect(() => {
    if (!open) {
      setSearchTerm("")
      setOrgsWithMultipleSubscriptions(new Set())
    }
  }, [open])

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

  const selectedSummary = useMemo(() => {
    if (selectedIds.length === 0) return "All organizations"
    if (selectedIds.length === 1) {
      const o = organizations.find((org) => org.id === selectedIds[0])
      return o?.name ?? `Org #${selectedIds[0]}`
    }
    return `${selectedIds.length} organizations`
  }, [organizations, selectedIds])

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return organizations
    return organizations.filter((org) => {
      if (org.name.toLowerCase().includes(q)) return true
      return normalizeDomains(org).some((d) => d.toLowerCase().includes(q))
    })
  }, [organizations, searchTerm])

  const { selectedOrgs, otherOrgs } = useMemo(() => {
    if (selectedIds.length === 0) {
      return { selectedOrgs: [] as OrganizationSwitchItem[], otherOrgs: filtered }
    }
    const byId = new Map(filtered.map((o) => [o.id, o]))
    const selected: OrganizationSwitchItem[] = []
    for (const id of selectedIds) {
      const o = byId.get(id)
      if (o) selected.push(o)
    }
    const selectedSet = new Set(selectedIds)
    const other = filtered.filter((o) => !selectedSet.has(o.id))
    return { selectedOrgs: selected, otherOrgs: other }
  }, [filtered, selectedIds])

  const selectAll = useCallback(() => {
    onChange([])
  }, [onChange])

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
            Choose which organizations to include. Empty selection means all organizations.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto px-6 py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              Currently selected:{" "}
              <span className="font-semibold text-foreground">{selectedSummary}</span>
            </p>
            {!isAllScope && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={selectAll}
              >
                <RotateCcw className="size-3.5" />
                Reset to all organizations
              </Button>
            )}
          </div>

          <div className="relative flex items-center rounded-md border border-input bg-background px-3 shadow-xs">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search organizations or domains..."
              className="h-10 border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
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
                    Include every organization in your subscription
                  </p>
                </div>
                {isAllScope && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15">
                    <Check className="h-5 w-5 text-primary" />
                  </div>
                )}
              </div>
            </button>

            {filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {searchTerm.trim() ? "No organizations found matching your search" : "No organizations available"}
              </p>
            ) : isAllScope ? (
              filtered.map((org) => (
                <OrganizationSwitchRow
                  key={org.id}
                  org={org}
                  highlighted={false}
                  onToggle={toggleOrg}
                />
              ))
            ) : (
              <>
                {selectedOrgs.length > 0 && (
                  <>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Selected</p>
                    {selectedOrgs.map((org) => (
                      <OrganizationSwitchRow
                        key={org.id}
                        org={org}
                        highlighted={selectedIdSet.has(org.id)}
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
                    ))}
                  </>
                )}
                {otherOrgs.length > 0 && (
                  <>
                    {selectedOrgs.length > 0 && (
                      <p className="pt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Other organizations
                      </p>
                    )}
                    {otherOrgs.map((org) => (
                      <OrganizationSwitchRow
                        key={org.id}
                        org={org}
                        highlighted={selectedIdSet.has(org.id)}
                        onToggle={toggleOrg}
                      />
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
})
