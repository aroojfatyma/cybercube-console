"use client"

import { useMemo, useState } from "react"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts"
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
  Critical: "#B794F6",
  High: "#9257c9",
  Medium: "#673199",
  Low: "#4C1D95",
}

type SeverityPieItem = {
  level: IncidentSeverityLevel
  value: number
  percent: number
  color: string
}

function getTypeTotal(item: IncidentTypeSeverityItem) {
  return severityOrder.reduce((sum, level) => sum + item.severities[level], 0)
}

export function IncidentTypesBySeverity({ data, isLoading = false }: IncidentTypesBySeverityProps) {
  const [selectedType, setSelectedType] = useState<string>("__overall__")
  const [activeLevel, setActiveLevel] = useState<IncidentSeverityLevel | null>(null)

  const orderedData = useMemo(() => {
    const severityWeight: Record<IncidentSeverityLevel, number> = {
      Critical: 4,
      High: 3,
      Medium: 2,
      Low: 1,
    }

    return [...data]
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

        const totalDelta = getTypeTotal(b) - getTypeTotal(a)
        if (totalDelta !== 0) {
          return totalDelta
        }

        return a.type.localeCompare(b.type)
      })
  }, [data])

  const allTypesTotal = orderedData.reduce((sum, item) => sum + getTypeTotal(item), 0)
  const hasData = allTypesTotal > 0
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

  const pieData = useMemo(
    () =>
      severityOrder
        .map((level) => {
          const value = selectedSeverities[level]
          const percent = selectedTotal > 0 ? Math.round((value / selectedTotal) * 100) : 0
          return {
            level,
            value,
            percent,
            color: severityColors[level],
          } as SeverityPieItem
        })
        .filter((item) => item.value > 0),
    [selectedSeverities, selectedTotal],
  )

  return (
    <Card className="glass-card p-5 relative overflow-hidden flex flex-col h-full bg-card/50 border-white/5">
      <div className="absolute -left-10 -top-8 h-40 w-40 rounded-full blur-[80px] opacity-20" style={{ backgroundColor: "rgba(124, 91, 200, 0.18)" }} />
      <div className="absolute bottom-4 right-0 h-44 w-44 rounded-full blur-[90px] opacity-20" style={{ backgroundColor: "rgba(125, 95, 168, 0.16)" }} />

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
                  <SelectContent className="max-h-64 overflow-y-auto border-border/60 bg-popover/95 backdrop-blur-sm">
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
                <div className="relative">
                  <div className="absolute inset-[12%] rounded-full border border-white/10" />
                  <div className="h-[170px] w-[170px] drop-shadow-[0_18px_34px_rgba(124,91,200,0.2)]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={72}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                          startAngle={90}
                          endAngle={-270}
                          onMouseEnter={(_, index) => setActiveLevel(pieData[index]?.level ?? null)}
                          onMouseLeave={() => setActiveLevel(null)}
                        >
                          {pieData.map((entry) => (
                            <Cell
                              key={entry.level}
                              fill={entry.color}
                              stroke={activeLevel === entry.level ? "rgba(255,255,255,0.55)" : "none"}
                              strokeWidth={activeLevel === entry.level ? 1.5 : 0}
                              fillOpacity={activeLevel && activeLevel !== entry.level ? 0.35 : 1}
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Incidents</span>
                    <span className="text-2xl font-semibold text-foreground">{selectedTotal}</span>
                  </div>
                </div>

                <div className="w-full max-w-[280px] space-y-2">
                  {severityOrder.map((level) => {
                    const count = selectedSeverities[level]
                    const pct = selectedTotal > 0 ? Math.round((count / selectedTotal) * 100) : 0
                    const isActive = activeLevel === level
                    return (
                      <div
                        key={`pie-${level}`}
                        className={`flex cursor-default items-center justify-between gap-3 rounded-md px-2 py-1 text-xs transition-colors ${
                          isActive ? "bg-white/5" : ""
                        }`}
                        onMouseEnter={() => setActiveLevel(level)}
                        onMouseLeave={() => setActiveLevel(null)}
                      >
                        <span className="inline-flex items-center gap-1.5 text-foreground/85">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: severityColors[level] }} />
                          {level}
                        </span>
                        <span className={isActive ? "text-foreground" : "text-muted-foreground"}>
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
