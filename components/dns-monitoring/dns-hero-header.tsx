"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Bell, Globe2, Plus, Radio } from "lucide-react"
import { dnsType } from "./dns-typography"

type DnsHeroHeaderProps = {
  organizationLabel: string
  monitorCount: number
  runningCount: number
  canManage: boolean
  onGetNotified: () => void
  onCreateMonitor: () => void
}

export function DnsHeroHeader({
  organizationLabel,
  monitorCount,
  runningCount,
  canManage,
  onGetNotified,
  onCreateMonitor,
}: DnsHeroHeaderProps) {
  return (
    <header className="relative mb-8 overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.07] via-card to-chart-2/[0.06] px-5 py-6 shadow-sm sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-48 w-48 rounded-full bg-chart-2/10 blur-3xl" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-sm ring-1 ring-primary/20">
              <Globe2 className="h-5 w-5" />
            </div>
            <h1 className={dnsType.pageTitle}>DNS Monitoring</h1>
            <Badge variant="secondary" className="text-xs font-medium">
              Resolution
            </Badge>
          </div>
          <p className={cn("max-w-2xl text-pretty", dnsType.pageLead)}>
            Create monitors, run checks, and review DNS record changes or alert activity.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
              {organizationLabel}
            </Badge>
            <span className={dnsType.meta}>
              <Radio className="mr-1 inline h-3.5 w-3.5 text-emerald-500" />
              <span className="font-medium text-foreground">{runningCount}</span> of{" "}
              <span className="font-medium text-foreground">{monitorCount}</span> monitors running
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="gap-2 text-sm" disabled={!canManage} onClick={onGetNotified}>
            <Bell className="h-4 w-4" />
            Get Notified
          </Button>
          <Button size="sm" className="gap-2 text-sm shadow-sm" disabled={!canManage} onClick={onCreateMonitor}>
            <Plus className="h-4 w-4" />
            Add monitor
          </Button>
        </div>
      </div>
    </header>
  )
}
