"use client"

import { useMemo, useState } from "react"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
export type IncidentSeverityLevel = "Critical" | "High" | "Medium" | "Low"

export type IncidentTypeSeverityItem = {
  type: string
  rawType?: string
  severities: Record<IncidentSeverityLevel, number>
}

type IncidentTypesBySeverityProps = {
  data: IncidentTypeSeverityItem[]
  isLoading?: boolean
}

const severityOrder: IncidentSeverityLevel[] = ["Critical", "High", "Medium", "Low"]

const severityColors: Record<IncidentSeverityLevel, string> = {
  Critical: "#7C5BC8",
  High: "#7d5fa8",
  Medium: "#6A2FB4",
  Low: "#362766",
}

function getTypeTotal(item: IncidentTypeSeverityItem) {
  return severityOrder.reduce((sum, level) => sum + item.severities[level], 0)
}

export function IncidentTypesBySeverity({ data, isLoading = false }: IncidentTypesBySeverityProps) {
  const [selectedType, setSelectedType] = useState<string>("__overall__")

  const orderedData = useMemo(() => {
    const severityWeight: Record<IncidentSeverityLevel, number> = {
      Critical: 4,
      High: 3,
      Medium: 2,
      Low: 1,
    }

    return [...data]
      .filter((item) => getTypeTotal(item) > 0)
      .sort((a, b) => {
        const scoreA = severityOrder.reduce(
          (sum, level) => sum + a.severities[level] * severityWeight[level],
          0,
        )
        const scoreB = severityOrder.reduce(
          (sum, level) => sum + b.severities[level] * severityWeight[level],
          0,
        )

        if (scoreB !== scoreA) {
          return scoreB - scoreA
        }

        return getTypeTotal(b) - getTypeTotal(a)
      })
  }, [data])

  const hasData = orderedData.length > 0
  const allTypesTotal = orderedData.reduce((sum, item) => sum + getTypeTotal(item), 0)
  const selectedItem =
    selectedType === "__overall__"
      ? null
      : orderedData.find((item) => (item.rawType || item.type) === selectedType) ?? null

  const selectedSeverities = useMemo(() => {
    if (selectedItem) {
      return selectedItem.severities
    }

    return orderedData.reduce(
      (acc, item) => {
        severityOrder.forEach((level) => {
          acc[level] += item.severities[level]
        })
        return acc
      },
      { Critical: 0, High: 0, Medium: 0, Low: 0 },
    )
  }, [orderedData, selectedItem])

  const selectedTotal = severityOrder.reduce((sum, level) => sum + selectedSeverities[level], 0)

  const pieBackground = useMemo(() => {
    if (selectedTotal <= 0) {
      return "conic-gradient(#3F2B63 0deg 360deg)"
    }

    let cumulative = 0
    const segments = severityOrder.map((level) => {
      const value = selectedSeverities[level]
      if (value <= 0) {
        return null
      }
      const start = (cumulative / selectedTotal) * 360
      cumulative += value
      const end = (cumulative / selectedTotal) * 360
      return `${severityColors[level]} ${start}deg ${end}deg`
    })

    return `conic-gradient(${segments.filter(Boolean).join(", ")})`
  }, [selectedSeverities, selectedTotal])

  return (
    <Card className="glass-card p-5 relative overflow-hidden flex flex-col h-full bg-card/50 border-white/5">
      <div
        className="absolute -left-10 -top-8 w-40 h-40 rounded-full blur-[80px] opacity-20"
        style={{ backgroundColor: "var(--chart-1)" }}
      />
      <div
        className="absolute right-0 bottom-4 w-44 h-44 rounded-full blur-[90px] opacity-20"
        style={{ backgroundColor: "var(--chart-2)" }}
      />

      <div className="relative flex flex-col h-full min-h-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-lg font-semibold tracking-tight">Incident Types by Severity</h3>
            <p className="text-xs text-muted-foreground">Ranked by severity impact in selected timeframe</p>
          </div>
          <div className="rounded-md border border-border/50 bg-secondary/20 px-2 py-1 text-xs text-muted-foreground">
            Total: <span className="font-medium text-foreground/90">{allTypesTotal}</span>
          </div>
        </div>

        <div className="relative flex-1 min-h-0">
          {isLoading ? (
            <div className="flex h-full min-h-[180px] items-center justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
            </div>
          ) : !hasData ? (
            <div className="flex h-full min-h-[180px] items-center justify-center text-center">
              <p className="text-sm text-muted-foreground">No severity breakdown available for this period.</p>
            </div>
          ) : (
            <div className="flex h-full min-h-[220px] flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Scope:</span>
                <Select value={selectedType} onValueChange={setSelectedType}>
                  <SelectTrigger className="h-8 w-[220px] border-border/60 bg-background/40 text-xs">
                    <SelectValue placeholder="Select incident type" />
                  </SelectTrigger>
                  <SelectContent className="border-border/60 bg-popover/95 backdrop-blur-sm">
                    <SelectItem value="__overall__">Overall (All types)</SelectItem>
                    {orderedData.map((item) => (
                      <SelectItem key={item.rawType || item.type} value={item.rawType || item.type}>
                        {item.type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-1 flex-col items-center justify-center gap-5">
                <div className="relative h-[170px] w-[170px]">
                  <div className="h-full w-full rounded-full" style={{ background: pieBackground }} />
                  <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-card/95 text-center">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Incidents</span>
                    <span className="text-2xl font-semibold text-foreground">{selectedTotal}</span>
                  </div>
                </div>

                <div className="w-full max-w-[280px] space-y-2">
                  {severityOrder.map((level) => {
                    const count = selectedSeverities[level]
                    const pct = selectedTotal > 0 ? Math.round((count / selectedTotal) * 100) : 0
                    return (
                      <div key={`pie-${level}`} className="flex items-center justify-between gap-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-foreground/85">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: severityColors[level] }} />
                          {level}
                        </span>
                        <span className="text-muted-foreground">
                          {count} ({pct}%)
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
          </div>
      </div>
    </Card>
  )
}
