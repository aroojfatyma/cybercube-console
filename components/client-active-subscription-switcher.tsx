"use client"

import Link from "next/link"
import { useState } from "react"
import { Building2, Check, ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"

const heroGlassControlClassName =
  "border border-white/10 bg-white/[0.06] shadow-[0_16px_40px_-26px_rgba(124,92,255,0.85)] backdrop-blur-xl hover:border-white/20 hover:bg-white/[0.11]"

function SubscriptionIdentityBlock({
  name,
  id,
  showPickerIcon,
  isLoading = false,
  className,
  labelClassName,
  nameClassName,
  idClassName,
}: {
  name: string
  id: number
  showPickerIcon?: boolean
  isLoading?: boolean
  className?: string
  labelClassName?: string
  nameClassName?: string
  idClassName?: string
}) {
  return (
    <div className={cn("min-w-0 space-y-0.5 text-left", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-xs text-muted-foreground", labelClassName)}>
          Working in subscription
        </span>
        {showPickerIcon ? (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        ) : null}
      </div>
      {isLoading ? (
        <>
          <Skeleton className={cn("h-4 w-32", nameClassName)} />
          <Skeleton className={cn("h-3 w-16", idClassName)} />
        </>
      ) : (
        <>
          <p className={cn("truncate text-sm font-semibold text-foreground sm:text-base", nameClassName)}>
            {name}
          </p>
          <p className={cn("text-xs text-muted-foreground", idClassName)}>ID: {id}</p>
        </>
      )}
    </div>
  )
}

function HeroSubscriptionSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex h-[58px] w-[min(100%,320px)] items-center gap-3 rounded-2xl border px-3 sm:w-[320px]",
        heroGlassControlClassName,
        className,
      )}
      aria-hidden
    >
      <Skeleton className="h-9 w-9 shrink-0 rounded-xl bg-white/10" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-2.5 w-20 bg-white/10" />
        <Skeleton className="h-4 w-36 bg-white/10" />
      </div>
      <Skeleton className="h-4 w-4 shrink-0 rounded bg-white/10" />
    </div>
  )
}

function CardSubscriptionSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("border-border/60 bg-card/80", className)}>
      <CardContent className="p-3 sm:p-4">
        <SubscriptionIdentityBlock name="" id={0} isLoading />
      </CardContent>
    </Card>
  )
}

type ClientActiveSubscriptionSwitcherProps = {
  variant?: "card" | "hero"
  className?: string
}

export function ClientActiveSubscriptionSwitcher({
  variant = "card",
  className,
}: ClientActiveSubscriptionSwitcherProps) {
  const {
    subscriptions,
    activeSubscription,
    setActiveSubscription,
    hasMultipleSubscriptions,
    needsSelection,
    isLoading,
    isEnriching,
    isClientUser,
  } = useClientActiveSubscription()
  const [open, setOpen] = useState(false)

  const isResolvingActiveSubscription =
    isLoading ||
    isEnriching ||
    (activeSubscription != null &&
      isPlaceholderSubscriptionName(activeSubscription.name, activeSubscription.id))

  if (!isClientUser) return null

  if (isResolvingActiveSubscription && !needsSelection) {
    return variant === "hero" ? (
      <HeroSubscriptionSkeleton className={className} />
    ) : (
      <CardSubscriptionSkeleton className={className} />
    )
  }

  if (isLoading) return null

  if (needsSelection) {
    const chooseLabel = "Choose subscription"
    if (variant === "hero") {
      return (
        <Button
          type="button"
          variant="outline"
          asChild
          className={cn(
            "h-[58px] w-[min(100%,320px)] justify-start gap-3 rounded-2xl px-3 text-left sm:w-[320px]",
            heroGlassControlClassName,
            className,
          )}
        >
          <Link href="/select-subscription">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45">
                Subscription
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-white">
                {chooseLabel}
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/55" />
          </Link>
        </Button>
      )
    }

    return (
      <Card className={cn("border-border/60 bg-card/80", className)}>
        <CardContent className="p-3 sm:p-4">
          <Link
            href="/select-subscription"
            className="flex w-full items-center justify-between gap-2 rounded-md text-left outline-none ring-offset-background transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="min-w-0 space-y-0.5">
              <span className="text-xs text-muted-foreground">Working in subscription</span>
              <p className="truncate text-sm font-semibold text-foreground sm:text-base">
                {chooseLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                {subscriptions.length} subscriptions available
              </p>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </CardContent>
      </Card>
    )
  }

  if (!activeSubscription) return null

  const handleSelect = (subscriptionId: number) => {
    setActiveSubscription(subscriptionId)
    setOpen(false)
  }

  if (variant === "hero") {
    if (!hasMultipleSubscriptions) return null

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={cn(
              "h-[58px] w-[min(100%,320px)] justify-start gap-3 rounded-2xl px-3 text-left sm:w-[320px]",
              heroGlassControlClassName,
              className,
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45">
                Subscription
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-white">
                {activeSubscription.name}
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/55" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(100vw-2rem,320px)] p-0" align="start">
          <Command>
            <CommandList>
              <CommandEmpty>No subscriptions found.</CommandEmpty>
              <CommandGroup>
                {subscriptions.map((sub) => {
                  const isActive = sub.id === activeSubscription.id
                  const nameLoading =
                    isEnriching && isPlaceholderSubscriptionName(sub.name, sub.id)
                  return (
                    <CommandItem
                      key={sub.id}
                      value={`${sub.name} ${sub.id}`}
                      onSelect={() => handleSelect(sub.id)}
                    >
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          {nameLoading ? (
                            <>
                              <Skeleton className="h-4 w-32" />
                              <Skeleton className="h-3 w-14" />
                            </>
                          ) : (
                            <>
                              <p className="truncate text-sm font-medium">{sub.name}</p>
                              <p className="text-xs text-muted-foreground">ID: {sub.id}</p>
                            </>
                          )}
                        </div>
                        {isActive ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                      </div>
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

  if (!hasMultipleSubscriptions) {
    return (
      <Card className={cn("border-border/60 bg-card/80", className)}>
        <CardContent className="p-3 sm:p-4">
          <SubscriptionIdentityBlock name={activeSubscription.name} id={activeSubscription.id} />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={cn("border-border/60 bg-card/80", className)}>
      <CardContent className="p-3 sm:p-4">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="w-full rounded-md text-left outline-none ring-offset-background transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SubscriptionIdentityBlock
                name={activeSubscription.name}
                id={activeSubscription.id}
                showPickerIcon
              />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
            <Command>
              <CommandList>
                <CommandEmpty>No subscriptions found.</CommandEmpty>
                <CommandGroup>
                  {subscriptions.map((sub) => {
                    const isActive = sub.id === activeSubscription.id
                    const nameLoading =
                      isEnriching && isPlaceholderSubscriptionName(sub.name, sub.id)
                    return (
                      <CommandItem
                        key={sub.id}
                        value={`${sub.name} ${sub.id}`}
                        onSelect={() => handleSelect(sub.id)}
                      >
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            {nameLoading ? (
                              <>
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-3 w-14" />
                              </>
                            ) : (
                              <>
                                <p className="truncate text-sm font-medium">{sub.name}</p>
                                <p className="text-xs text-muted-foreground">ID: {sub.id}</p>
                              </>
                            )}
                          </div>
                          {isActive ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
                        </div>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </CardContent>
    </Card>
  )
}

export { heroGlassControlClassName as subscriptionSwitcherHeroGlassClassName }
