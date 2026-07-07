"use client"

import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { buildDashboardLink } from "@/lib/dashboard-links"
import { CUBEX_CHART_BAR_COLOR, CUBEX_CHART_CARD_GLOW } from "./chart-tokens"

export type ThreatCompositionItem = {
  name: string
  value: number
  color: string
  glowColor: string
  rawType?: string
}

type ThreatCompositionProps = {
  items: ThreatCompositionItem[]
  baseLinkParams: { orgIds?: Array<string | number>; from?: string; to?: string }
  isLoading?: boolean
}

export function ThreatComposition({ items, baseLinkParams, isLoading = false }: ThreatCompositionProps) {
  const router = useRouter()
  const maxValue = Math.max(...items.map((t) => t.value), 1)
  const hasData = items.length > 0

  return (
    <Card className="glass-card p-5 relative overflow-hidden h-full w-full min-h-[260px] flex flex-col">
      <div
        className="absolute -left-16 -top-16 w-56 h-56 rounded-full blur-[80px] pointer-events-none"
        style={{ backgroundColor: CUBEX_CHART_CARD_GLOW }}
      />

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div className="mb-5 flex-shrink-0">
          <h3 className="text-lg font-semibold">Incident Distribution</h3>
        </div>

        <div className="space-y-4 flex-1 min-h-0 min-w-0">
          {isLoading ? (
            <div className="flex h-full min-h-[180px] items-center justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
            </div>
          ) : !hasData ? (
            <div className="flex h-full min-h-[180px] items-center justify-center text-center">
              <p className="text-sm text-muted-foreground">No incident distribution available.</p>
            </div>
          ) : (
            items.map((threat) => (
              <div
                key={threat.name}
                className="group cursor-pointer"
                onClick={() =>
                  router.push(
                    buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      category: threat.rawType || threat.name,
                    })
                  )
                }
              >
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CUBEX_CHART_BAR_COLOR }} />
                    <span className="text-foreground/80 group-hover:text-foreground transition-colors duration-200">
                      {threat.name}
                    </span>
                  </div>
                  <span className="text-muted-foreground group-hover:text-foreground transition-colors duration-200 font-medium tabular-nums">
                    {threat.value}
                  </span>
                </div>
                <div className="h-3.5 bg-secondary/50 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-opacity duration-200 group-hover:opacity-100 opacity-90"
                    style={{
                      width: `${(threat.value / maxValue) * 100}%`,
                      backgroundColor: CUBEX_CHART_BAR_COLOR,
                      minWidth: threat.value > 0 ? 4 : 0,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Card>
  )
}
