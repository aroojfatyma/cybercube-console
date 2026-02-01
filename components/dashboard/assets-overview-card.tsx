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

            <div className="dashboard-card min-h-[240px] h-[260px] sm:h-[270px] md:h-[270px] lg:h-[280px] animate-fade-in-left relative overflow-hidden group">
                <div className="flex items-center justify-between mb-2 sm:mb-3 relative z-10">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Total Assets Overview
                    </h3>
                </div>

                <div className="relative h-40 sm:h-44 md:h-44 lg:h-48 flex items-center justify-center min-w-0">
                    {/* Center Glow */}
                    <div className="absolute w-[160px] h-[160px] sm:w-[180px] sm:h-[180px] md:w-[190px] md:h-[190px] lg:w-[200px] lg:h-[200px] bg-primary/20 blur-[50px] sm:blur-[60px] lg:blur-[70px] rounded-full animate-pulse-glow" />

                    {/* Orbital Rings */}
                    <div className="absolute w-[150px] h-[150px] sm:w-[170px] sm:h-[170px] md:w-[180px] md:h-[180px] lg:w-[190px] lg:h-[190px] border border-primary/10 rounded-full animate-spin-slow" />
                    <div className="absolute w-[110px] h-[110px] sm:w-[130px] sm:h-[130px] md:w-[135px] md:h-[135px] lg:w-[140px] lg:h-[140px] border border-primary/20 rounded-full animate-spin-reverse-slow" />

                    {/* Central Node – Total Assets bubble */}
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 lg:w-28 lg:h-28 rounded-full bg-background/80 backdrop-blur-2xl border border-white/20 shadow-2xl flex flex-col items-center justify-center z-20 group-hover:scale-105 transition-transform duration-500">
                        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/10 to-transparent opacity-50" />
                        <span className="text-base sm:text-lg md:text-xl lg:text-xl font-semibold tracking-tight text-foreground tabular-nums relative z-10">1,230</span>
                        <span className="text-[10px] sm:text-xs text-primary mt-0.5 relative z-10">Total Assets</span>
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

