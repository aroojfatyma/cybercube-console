"use client"

import { Activity, AlertTriangle, CheckCircle2, MinusCircle, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { uptimeType } from "./uptime-typography"

type UptimeStatsRowProps = {
  total: number
  operational: number
  warning: number
  down: number
  paused: number
}

const cards = [
  { key: "total", label: "Total Monitors", icon: Activity, accent: "bg-primary/10 text-primary" },
  { key: "operational", label: "Operational", icon: CheckCircle2, accent: "bg-emerald-500/10 text-emerald-400" },
  { key: "warning", label: "Warning", icon: AlertTriangle, accent: "bg-amber-500/10 text-amber-400" },
  { key: "down", label: "Down", icon: XCircle, accent: "bg-rose-500/10 text-rose-400" },
  { key: "paused", label: "Paused", icon: MinusCircle, accent: "bg-slate-500/10 text-slate-300" },
] as const

export function UptimeStatsRow({ total, operational, warning, down, paused }: UptimeStatsRowProps) {
  const values = { total, operational, warning, down, paused }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon
        const value = values[card.key]
        return (
          <div
            key={card.key}
            className="flex items-center gap-4 rounded-xl border border-border/70 bg-card px-5 py-4 shadow-sm transition-colors hover:border-border"
          >
            <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-lg", card.accent)}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className={cn("text-2xl font-bold tabular-nums", card.key === "down" && value > 0 && "text-rose-400", card.key === "operational" && "text-emerald-400", card.key === "warning" && value > 0 && "text-amber-400")}>
                {value}
              </p>
              <p className={uptimeType.meta}>{card.label}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
