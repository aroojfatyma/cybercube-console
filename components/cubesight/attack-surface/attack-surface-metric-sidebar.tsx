"use client"

import type { ComponentType } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export type AttackSurfaceMetricItem = {
  id: string
  label: string
  count: number
  isLoading?: boolean
  icon: ComponentType<{ className?: string }>
  accentClass?: string
  accentBgClass?: string
  danger?: boolean
}

type AttackSurfaceMetricSidebarProps = {
  items: AttackSurfaceMetricItem[]
  activeId: string
  onSelect: (id: string) => void
  className?: string
}

export function AttackSurfaceMetricSidebar({
  items,
  activeId,
  onSelect,
  className,
}: AttackSurfaceMetricSidebarProps) {
  return (
    <aside
      className={cn(
        "flex w-[148px] shrink-0 flex-col gap-2 sm:w-[156px]",
        className,
      )}
    >
      {items.map((item) => {
        const Icon = item.icon
        const isActive = activeId === item.id
        const showDanger = item.danger && item.count > 0

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn(
              "group relative flex h-[88px] flex-col justify-between overflow-hidden rounded-xl border p-3 text-left transition-all duration-200",
              "border-border/60 bg-card/50 hover:border-border hover:bg-muted/30",
              isActive && "border-primary/60 bg-primary/10 ring-2 ring-primary/40 ring-offset-0",
            )}
          >
            <div className="flex items-start justify-between gap-1">
              <span className="text-[11px] font-medium leading-tight text-foreground/90">
                {item.label}
              </span>
              <div
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                  item.accentBgClass ?? "border-primary/25 bg-primary/15",
                )}
              >
                <Icon className={cn("h-3.5 w-3.5", item.accentClass ?? "text-primary")} />
              </div>
            </div>

            <div className="flex items-end justify-between">
              {item.isLoading ? (
                <Skeleton className="h-6 w-10 rounded-md" />
              ) : (
                <span
                  className={cn(
                    "text-xl font-bold tabular-nums leading-none",
                    showDanger ? "text-destructive" : "text-foreground",
                  )}
                >
                  {item.count.toLocaleString()}
                </span>
              )}
            </div>
          </button>
        )
      })}
    </aside>
  )
}
