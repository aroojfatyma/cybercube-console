"use client"

import Link from "next/link"
import { Clock, Sparkles } from "lucide-react"
import type { DashboardAssetCounts } from "@/hooks/use-dashboard-data"

export function AssetsOverviewCard({
  counts,
  loading = false,
}: {
  counts?: DashboardAssetCounts | null
  loading?: boolean
} = {}) {
  const total = counts?.total ?? 0
  const domains = (counts?.domains ?? 0).toLocaleString()
  const hosts = (counts?.hosts ?? 0).toLocaleString()
  const portsServices = (counts?.portsServices ?? 0).toLocaleString()
  const ips = (counts?.ips ?? 0).toLocaleString()

  return (
    <div className="relative min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2 sm:gap-3 lg:absolute lg:-top-16 lg:right-0 lg:mb-0 z-10">
            <button className="flex items-center gap-2 rounded-full border border-border/50 bg-background/50 px-3 py-2 text-xs sm:text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:bg-background hover:shadow-md hover:border-primary/30 active:scale-95 backdrop-blur-md whitespace-nowrap shrink-0">
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                <span>Range</span>
            </button>
            <button className="flex items-center gap-2 rounded-full border border-border/50 bg-background/50 px-3 py-2 text-xs sm:text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:bg-background hover:shadow-md hover:border-primary/30 active:scale-95 backdrop-blur-md group whitespace-nowrap shrink-0">
                <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-500 group-hover:rotate-12 transition-transform shrink-0" />
                <span>AI Summary</span>
            </button>
        </div>

        <div className="dashboard-card min-h-[200px] sm:min-h-[220px] md:min-h-[240px] lg:min-h-[260px] xl:min-h-[280px] animate-fade-in-left relative overflow-hidden group flex flex-col">
            <div className="flex items-center justify-between mb-2 sm:mb-3 relative z-10 shrink-0">
                <Link href="/cubesight/assets" className="text-xs font-medium uppercase tracking-wide text-muted-foreground truncate min-w-0 hover:text-foreground transition-colors">
                    Total Assets Overview
                </Link>
            </div>

            {loading ? (
              <div className="flex flex-1 min-h-[140px] sm:min-h-[160px] items-center justify-center">
                <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
              </div>
            ) : (
            <div className="relative flex-1 min-h-[140px] sm:min-h-[160px] flex items-center justify-center min-w-0 grow">
                <div className="absolute w-[120px] h-[120px] sm:w-[160px] sm:h-[160px] md:w-[180px] md:h-[180px] lg:w-[200px] lg:h-[200px] bg-primary/20 blur-[40px] sm:blur-[50px] lg:blur-[70px] rounded-full animate-pulse-glow" />
                <div className="absolute w-[100px] h-[100px] sm:w-[150px] sm:h-[150px] md:w-[170px] md:h-[170px] lg:w-[190px] lg:h-[190px] border border-primary/10 rounded-full animate-spin-slow" />
                <div className="absolute w-[80px] h-[80px] sm:w-[110px] sm:h-[110px] md:w-[135px] md:h-[135px] lg:w-[140px] lg:h-[140px] border border-primary/20 rounded-full animate-spin-reverse-slow" />

                <Link href="/cubesight/assets" className="relative w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-20 lg:h-20 rounded-full bg-background/80 backdrop-blur-2xl border border-white/20 shadow-2xl flex flex-col items-center justify-center z-20 shrink-0 hover:opacity-90 transition-opacity">
                    <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/10 to-transparent opacity-50" />
                    <span className="text-[9px] sm:text-xs md:text-sm lg:text-base font-semibold tracking-tight text-foreground tabular-nums relative z-10 leading-none">{total.toLocaleString()}</span>
                    <span className="text-[7px] sm:text-[8px] md:text-[10px] lg:text-xs text-primary mt-0.5 relative z-10 leading-tight">Total Assets</span>
                </Link>

                <Link href="/cubesight/assets?tab=domains" className="absolute top-1 left-2 sm:top-3 sm:left-4 md:top-5 md:left-7 w-12 h-12 sm:w-14 sm:h-14 md:w-18 md:h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:0ms] text-center hover:opacity-90 transition-opacity">
                    <span className="text-xs sm:text-sm font-semibold text-foreground leading-tight">{domains}</span>
                    <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-wide leading-tight">Domains</span>
                </Link>

                <Link href="/cubesight/assets?tab=hosts" className="absolute top-1 right-2 sm:top-3 sm:right-4 md:top-5 md:right-7 w-12 h-12 sm:w-14 sm:h-14 md:w-18 md:h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:1000ms] text-center hover:opacity-90 transition-opacity">
                    <span className="text-xs sm:text-sm font-semibold text-foreground leading-tight">{hosts}</span>
                    <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-wide leading-tight">Hostname</span>
                </Link>

                <Link href="/cubesight/assets?tab=portsServices" className="absolute bottom-1 left-2 sm:bottom-3 sm:left-4 md:bottom-5 md:left-7 w-12 h-12 sm:w-14 sm:h-14 md:w-18 md:h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:2000ms] text-center hover:opacity-90 transition-opacity">
                    <span className="text-xs sm:text-sm font-semibold text-foreground leading-tight">{portsServices}</span>
                    <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-wide leading-tight">Open Ports</span>
                </Link>

                <Link href="/cubesight/assets?tab=ips" className="absolute bottom-1 right-2 sm:bottom-3 sm:right-4 md:bottom-5 md:right-7 w-12 h-12 sm:w-14 sm:h-14 md:w-18 md:h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:3000ms] text-center hover:opacity-90 transition-opacity">
                    <span className="text-xs sm:text-sm font-semibold text-foreground leading-tight">{ips}</span>
                    <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-wide leading-tight">IPs</span>
                </Link>
            </div>
            )}
        </div>
    </div>
  )
}

