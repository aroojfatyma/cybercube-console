"use client"

import Link from "next/link"
import { Package } from "lucide-react"
import type { DashboardAssetCounts } from "@/hooks/use-dashboard-data"

const TABS: { label: string; tab: "domains" | "hosts" | "ips" | "portsServices"; color: string }[] = [
  { label: "Domains", tab: "domains", color: "bg-primary" },
  { label: "Hostnames", tab: "hosts", color: "bg-indigo-400" },
  { label: "IPs", tab: "ips", color: "bg-blue-400" },
  { label: "Open Ports", tab: "portsServices", color: "bg-cyan-400" },
]

export function LatestAssetsCard({
  counts,
  loading = false,
}: {
  counts?: DashboardAssetCounts | null
  loading?: boolean
} = {}) {
  const max = Math.max(
    1,
    counts?.domains ?? 0,
    counts?.hosts ?? 0,
    counts?.ips ?? 0,
    counts?.portsServices ?? 0
  )
  const assets = TABS.map(({ label, tab, color }) => {
    const value = counts?.[tab] ?? 0
    return {
      label,
      value: String(value),
      width: `${value ? Math.round((value / max) * 100) : 0}%`,
      color,
      tab,
    }
  })

  return (
    <div className="dashboard-card h-full animate-fade-in-up delay-300">
        <div className="flex items-center justify-between mb-6">
            <Link href="/cubesight/assets" className="flex items-center gap-2 group/title">
                <div className="p-1.5 bg-primary/10 rounded-md">
                    <Package className="w-4 h-4 text-primary" />
                </div>
                <h3 className="text-base font-semibold text-foreground group-hover/title:text-primary transition-colors">Latest Assets</h3>
            </Link>
            <span className="text-xs text-muted-foreground">By type</span>
        </div>

        {loading ? (
          <div className="flex h-[160px] items-center justify-center">
            <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
          </div>
        ) : (
          <div className="space-y-5">
              {assets.map((item) => (
                  <Link key={item.tab} href={`/cubesight/assets?tab=${item.tab}`} className="block space-y-1.5 group hover:opacity-90 transition-opacity">
                      <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground group-hover:text-primary transition-colors">{item.label}</span>
                          <span className="font-semibold text-foreground">{item.value}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                          <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${item.color} shadow-[0_0_10px_rgba(0,0,0,0.1)]`}
                              style={{ width: item.width }}
                          />
                      </div>
                  </Link>
              ))}
          </div>
        )}
    </div>
  )
}
