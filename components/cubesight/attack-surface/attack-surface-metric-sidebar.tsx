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
  selectedCount?: number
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
    <aside className={cn("flex w-[152px] shrink-0 flex-col gap-2 sm:w-[160px]", className)}>
      {items.map((item) => {
        const Icon = item.icon
        const isActive = activeId === item.id
        const showDanger = item.danger && item.count > 0
        const showSelected = isActive && item.id === "domains"

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-200",
              "border-[#1e1e2e] bg-[#161621]",
              isActive
                ? "border-[#7C3AED] bg-[#7C3AED]/10 shadow-[0_0_0_1px_rgba(124,58,237,0.35)]"
                : "hover:border-[#252836]",
            )}
          >
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&_svg]:h-4 [&_svg]:w-4",
                item.accentBgClass ?? "bg-[#7C3AED]/15",
              )}
            >
              <Icon className={item.accentClass ?? "text-[#7C3AED]"} />
            </div>

            <div className="min-w-0 flex flex-1 flex-col gap-0.5">
              <span className="truncate text-[11px] font-medium leading-tight text-white/90">
                {item.label}
              </span>
              {item.isLoading ? (
                <Skeleton className="mt-0.5 h-6 w-10 rounded-md" />
              ) : (
                <span
                  className={cn(
                    "text-xl font-bold tabular-nums leading-none",
                    showDanger ? "text-destructive" : "text-white",
                  )}
                >
                  {item.count.toLocaleString()}
                </span>
              )}
              {showSelected && (
                <span className="text-[10px] font-medium text-[#8b8fa3]">Selected</span>
              )}
            </div>
          </button>
        )
      })}
    </aside>
  )
}
