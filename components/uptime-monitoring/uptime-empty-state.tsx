"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Activity, Plus } from "lucide-react"
import { uptimeType } from "./uptime-typography"

type UptimeEmptyStateProps = {
  canManage: boolean
  onCreate: () => void
}

export function UptimeEmptyState({ canManage, onCreate }: UptimeEmptyStateProps) {
  return (
    <Card className="border-dashed border-border/80 shadow-sm">
      <CardContent className="flex flex-col items-center py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <Activity className="h-7 w-7" />
        </div>
        <h3 className={cn("mt-5", uptimeType.sectionTitle)}>No monitors yet</h3>
        <p className={cn("mt-2 max-w-md", uptimeType.bodyMuted)}>
          Add a URL to start tracking HTTP availability and response times for this organization.
        </p>
        <Button className="mt-6 gap-2 text-sm shadow-sm" disabled={!canManage} onClick={onCreate}>
          <Plus className="h-4 w-4" />
          Add monitor
        </Button>
      </CardContent>
    </Card>
  )
}
