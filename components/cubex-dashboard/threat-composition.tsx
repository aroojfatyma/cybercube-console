"use client"

import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { buildDashboardLink } from "@/lib/dashboard-links"
import { Loader2 } from "lucide-react"

export type ThreatCompositionItem = {
  name: string
  value: number
  color: string
  glowColor: string
  rawType?: string
}

const chartColors = ["#7C5BC8"]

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
      <div className="absolute -left-20 -top-20 w-64 h-64 bg-purple/10 rounded-full blur-[80px]" />

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div className="mb-5 flex-shrink-0">
          <h3 className="text-lg font-semibold">Incident Distribution</h3>
        </div>

        <div className="space-y-4 flex-1 min-h-0 min-w-0">
          {isLoading ? (
            <div className="flex h-full min-h-[180px] items-center justify-center">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading...</span>
              </div>
            </div>
          ) : !hasData ? (
            <div className="flex h-full min-h-[180px] items-center justify-center text-center">
              <p className="text-sm text-muted-foreground">No incident distribution available.</p>
            </div>
          ) : (
            items.map((threat, index) => (
              (() => {
                const accentColor = chartColors[index % chartColors.length]
                return (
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
                        <div
                          className="w-2 h-2 rounded-full shadow-lg group-hover:scale-125 transition-transform duration-[350ms]"
                          style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` }}
                        />
                        <span className="text-foreground/80 group-hover:text-foreground transition-colors duration-[350ms] font-regular">
                          {threat.name}
                        </span>
                      </div>
                      <span className="text-muted-foreground group-hover:text-foreground transition-colors duration-[350ms] font-medium tracking-tight">
                        {threat.value}
                      </span>
                    </div>
                    <div className="h-3.5 bg-secondary/50 rounded-full overflow-hidden relative">
                      <div
                        className="h-full relative group-hover:opacity-100 opacity-90 progress-bar-animate rounded-full"
                        style={{
                          width: `${(threat.value / maxValue) * 100}%`,
                          backgroundColor: accentColor,
                          boxShadow: `0 0 12px ${accentColor}`,
                          animationDelay: `${index * 0.15}s`,
                          transition: "all 0.35s cubic-bezier(0.4, 0, 0.2, 1)",
                        }}
                      >
                        <div className="absolute inset-x-0 top-0 h-[1px] bg-white/40" />
                        <div className="absolute inset-x-0 bottom-0 h-[1px] bg-black/10" />
                      </div>
                    </div>
                  </div>
                )
              })()
            ))
          )}
        </div>
      </div>
    </Card>
  )
}
