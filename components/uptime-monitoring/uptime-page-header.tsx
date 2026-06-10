"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Activity, Plus } from "lucide-react"
import { uptimeType } from "./uptime-typography"

type UptimePageHeaderProps = {
  organizationLabel: string
  canManage: boolean
  onCreateMonitor: () => void
  creditsLoading?: boolean
  creditsRemaining?: number | null
  creditsOrgPickHint?: string | null
  showCredits?: boolean
}

export function UptimePageHeader({
  organizationLabel,
  canManage,
  onCreateMonitor,
  creditsLoading = false,
  creditsRemaining = null,
  creditsOrgPickHint = null,
  showCredits = false,
}: UptimePageHeaderProps) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <h1 className={uptimeType.pageTitle}>Uptime Monitoring</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-xs font-normal">
              {organizationLabel}
            </Badge>
            {showCredits ? (
              <span className={uptimeType.meta}>
                {creditsLoading
                  ? "Loading slots…"
                  : creditsOrgPickHint
                    ? creditsOrgPickHint
                    : creditsRemaining != null
                      ? `${creditsRemaining} monitor slots remaining`
                      : null}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <Button size="sm" className="gap-2 shrink-0" disabled={!canManage} onClick={onCreateMonitor}>
        <Plus className="h-4 w-4" />
        Add Monitor
      </Button>
    </header>
  )
}
