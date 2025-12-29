"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type AuditEntry = {
  id: string
  actor: string
  action: string
  time: string
  reason?: string
  requiresReason?: boolean
  status?: "pending" | "confirmed"
}

type AuditLogTimelineProps = {
  title?: string
  entries: AuditEntry[]
}

export function AuditLogTimeline({ title = "Audit Timeline", entries }: AuditLogTimelineProps) {
  const [reasons, setReasons] = useState<Record<string, string>>(() =>
    entries.reduce<Record<string, string>>((acc, entry) => {
      if (entry.reason) acc[entry.id] = entry.reason
      return acc
    }, {}),
  )

  return (
    <Card className="border border-border bg-card/70">
      <CardContent className="space-y-4 p-4">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <div className="space-y-4">
          {entries.map((entry, index) => (
            <div key={entry.id} className="grid gap-2 md:grid-cols-[24px_1fr]">
              <div className="flex flex-col items-center">
                <div className="h-2 w-2 rounded-full bg-muted-foreground" />
                {index !== entries.length - 1 ? <div className="mt-1 flex-1 border-l border-border" /> : null}
              </div>
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{entry.actor}</span>
                  <span>{entry.time}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">{entry.action}</p>
                {entry.status ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Status: <span className="text-foreground">{entry.status}</span>
                  </p>
                ) : null}
                {entry.requiresReason ? (
                  <div className="mt-3">
                    <Input
                      value={reasons[entry.id] ?? ""}
                      onChange={(event) =>
                        setReasons((prev) => ({
                          ...prev,
                          [entry.id]: event.target.value,
                        }))
                      }
                      placeholder="Provide override reason (required)"
                      className={cn("h-8", !(reasons[entry.id] ?? "").trim() && "border-amber-500/60")}
                    />
                  </div>
                ) : entry.reason ? (
                  <p className="mt-2 text-xs text-muted-foreground">Reason: {entry.reason}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
