"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, ChevronRight, Loader2 } from "lucide-react"

export type LatestIncidentItem = {
  id: string
  url: string
  severity: "Critical" | "High" | "Medium" | "Low"
}

const severityColor: Record<string, string> = {
  Critical: "bg-red-600",
  High: "bg-red-500",
  Medium: "bg-orange-500",
  Low: "bg-cyan-500",
}

type LatestIncidentsProps = {
  incidents: LatestIncidentItem[]
  viewAllHref: string
  baseLinkParams: { orgIds?: Array<string | number>; from?: string; to?: string }
  isLoading?: boolean
}

export function LatestIncidents({ incidents, viewAllHref, baseLinkParams, isLoading = false }: LatestIncidentsProps) {
  const router = useRouter()

  return (
    <Card className="glass-card p-5 flex flex-col flex-1 h-full">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="h-5 w-5 text-muted-foreground/70" />
        <h3 className="text-lg font-semibold">Latest Incidents</h3>
      </div>

      <div className="space-y-2 flex-1">
        {isLoading ? (
          <div className="flex h-full min-h-[180px] items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading...</span>
            </div>
          </div>
        ) : incidents.length === 0 ? (
          <div className="flex h-full min-h-[180px] items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">No recent incidents</p>
          </div>
        ) : (
          incidents.map((incident) => (
            <div
              key={incident.id}
              role="button"
              tabIndex={0}
              onClick={() =>
                router.push(
                  `/cubex/threats-hub?incidentId=${incident.id}${baseLinkParams.orgIds?.length ? `&orgIds=${baseLinkParams.orgIds.join(",")}` : ""}${baseLinkParams.from ? `&from=${baseLinkParams.from}` : ""}${baseLinkParams.to ? `&to=${baseLinkParams.to}` : ""}`
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  router.push(
                    `/cubex/threats-hub?incidentId=${incident.id}${baseLinkParams.orgIds?.length ? `&orgIds=${baseLinkParams.orgIds.join(",")}` : ""}${baseLinkParams.from ? `&from=${baseLinkParams.from}` : ""}${baseLinkParams.to ? `&to=${baseLinkParams.to}` : ""}`
                  )
                }
              }}
              className="p-2.5 rounded-lg bg-secondary/25 border border-border/40 hover:bg-secondary/40 hover:border-border/60 transition-all duration-[350ms] cursor-pointer group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div
                    className={`w-1.5 h-10 rounded-full ${severityColor[incident.severity] || "bg-muted"} shadow-[0_0_8px_rgba(0,0,0,0.3)] shrink-0`}
                  />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="font-medium text-sm mb-1 break-all">INC {incident.id}</div>
                    <div
                      className="text-xs text-muted-foreground font-regular truncate"
                      title={incident.url}
                    >
                      {incident.url}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <Button variant="ghost" className="w-full mt-3 text-muted-foreground hover:text-foreground transition-all duration-[350ms]" asChild>
        <Link href={viewAllHref}>
          View All Incidents
          <ChevronRight className="h-4 w-4 ml-1" />
        </Link>
      </Button>
    </Card>
  )
}
