"use client"

import type { CategoryItem } from "@/hooks/use-risk-profile-data"

export interface CategoryDistributionProps {
  categories?: CategoryItem[]
}

export function CategoryDistribution({ categories = [] }: CategoryDistributionProps) {
  return (
    <div className="dashboard-card flex h-full min-h-0 min-w-0 flex-col">
      <h3 className="shrink-0 text-lg font-semibold leading-tight text-foreground">
        Issue Dist. by Category
      </h3>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1 [scrollbar-gutter:stable]">
        <div className="flex flex-col gap-3 pb-1">
          {categories.length > 0 ? (
            categories.map((cat, i) => (
              <div key={i} className="group">
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span className="min-w-0 truncate pr-2 transition-colors group-hover:text-foreground">
                    {cat.label}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums transition-colors group-hover:text-foreground">
                    {cat.count}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full ${cat.color} transition-all duration-300 ease-out`}
                    style={{ width: cat.width }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="py-2 text-xs text-muted-foreground">No category data.</p>
          )}
        </div>
      </div>
    </div>
  )
}
