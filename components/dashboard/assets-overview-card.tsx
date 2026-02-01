 "use client"

import { Clock, Sparkles } from "lucide-react"

export function AssetsOverviewCard() {
    return (
        <div className="relative">
            <div className="mb-4 flex items-center justify-end gap-3 lg:absolute lg:-top-16 lg:right-0 lg:mb-0 z-10">
                <button className="flex items-center gap-2 rounded-full border border-border/50 bg-background/50 px-4 py-2 text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:bg-background hover:shadow-md hover:border-primary/30 active:scale-95 backdrop-blur-md">
                    <Clock className="h-4 w-4 text-primary" />
                    <span>Range</span>
                </button>
                <button className="flex items-center gap-2 rounded-full border border-border/50 bg-background/50 px-4 py-2 text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:bg-background hover:shadow-md hover:border-primary/30 active:scale-95 backdrop-blur-md group">
                    <Sparkles className="h-4 w-4 text-amber-500 group-hover:rotate-12 transition-transform" />
                    <span>AI Summary</span>
                </button>
            </div>

            <div className="dashboard-card h-[280px] animate-fade-in-left relative overflow-hidden group">
                <div className="flex items-center justify-between mb-3 relative z-10">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Total Assets Overview
                    </h3>
                </div>

                <div className="relative h-48 flex items-center justify-center">
                    {/* Center Glow */}
                    <div className="absolute w-[200px] h-[200px] bg-primary/20 blur-[70px] rounded-full animate-pulse-glow" />

                    {/* Orbital Rings */}
                    <div className="absolute w-[190px] h-[190px] border border-primary/10 rounded-full animate-spin-slow" />
                    <div className="absolute w-[140px] h-[140px] border border-primary/20 rounded-full animate-spin-reverse-slow" />

                    {/* Central Node - scaled for console */}
                    <div className="relative w-36 h-36 rounded-full bg-background/80 backdrop-blur-2xl border border-white/20 shadow-2xl flex flex-col items-center justify-center z-20 group-hover:scale-105 transition-transform duration-500">
                        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/10 to-transparent opacity-50" />
                        <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground tabular-nums relative z-10">1,230</span>
                        <span className="text-xs text-primary mt-1 relative z-10">Total Assets</span>
                    </div>

                    {/* Orbiting Satellite Nodes */}
                    <div className="absolute top-5 left-7 w-18 h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:0ms]">
                        <span className="text-sm font-semibold text-foreground">4</span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Domains</span>
                    </div>

                    <div className="absolute top-5 right-7 w-18 h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:1000ms]">
                        <span className="text-sm font-semibold text-foreground">46</span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Subdomains</span>
                    </div>

                    <div className="absolute bottom-5 left-7 w-18 h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:2000ms]">
                        <span className="text-sm font-semibold text-foreground">8</span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Cloud</span>
                    </div>

                    <div className="absolute bottom-5 right-7 w-18 h-18 rounded-full bg-background/60 backdrop-blur-xl border border-white/10 shadow-lg flex flex-col items-center justify-center animate-float [animation-delay:3000ms]">
                        <span className="text-sm font-semibold text-foreground">124</span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wide">IPs</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

