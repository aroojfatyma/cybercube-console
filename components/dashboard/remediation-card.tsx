 "use client"

import { ArrowUp, Activity } from "lucide-react"

export function RemediationCard() {
    return (
        <div className="dashboard-card min-h-[260px] h-[280px] sm:h-[290px] md:h-[300px] lg:h-[300px] xl:h-[320px] animate-fade-in-up delay-100 flex flex-col justify-between">
            <div>
                <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
                    <h3 className="text-sm font-semibold text-foreground sm:text-base break-words line-clamp-2 min-w-0">Remediation Performance</h3>
                    <span className="text-xs text-muted-foreground shrink-0">last 30 days</span>
                </div>

                <div className="flex items-end justify-between gap-3 mb-4">
                    <div className="min-w-0">
                        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
                            Avg MTTR
                        </div>
                        <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">6</span>
                            <span className="text-sm text-muted-foreground">days</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-medium text-emerald-500 bg-emerald-500/10 px-2.5 py-1 rounded-full shrink-0">
                        <ArrowUp className="w-4 h-4 shrink-0" />
                        <span>12%</span>
                    </div>
                </div>
            </div>

            <div className="relative h-[72px] w-full mb-4 group shrink-0">
                {/* Chart Background Glow */}
                <div className="absolute inset-0 bg-gradient-to-t from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                <svg viewBox="0 0 320 90" className="w-full h-full overflow-visible">
                    <defs>
                        <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="var(--primary)" />
                            <stop offset="50%" stopColor="#6366f1" />
                            <stop offset="100%" stopColor="#06b6d4" />
                        </linearGradient>
                        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                            <feMerge>
                                <feMergeNode in="coloredBlur" />
                                <feMergeNode in="SourceGraphic" />
                            </feMerge>
                        </filter>
                    </defs>
                    <path
                        d="M 0 60 Q 60 56, 92 58 T 156 46 T 210 38 T 262 34 T 320 24"
                        fill="none"
                        stroke="url(#lineGradient)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        className="animate-draw-line drop-shadow-lg"
                    />
                    <circle cx="320" cy="24" r="6" fill="#06b6d4" className="animate-pulse shadow-lg shadow-cyan-500/50" />
                </svg>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-border/40 pt-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 text-muted-foreground text-xs mb-0.5">
                        <Activity className="w-3.5 h-3.5 shrink-0" />
                        <span>In Progress</span>
                    </div>
                    <div className="text-xl font-semibold tabular-nums text-foreground">24</div>
                </div>
                <div className="pl-4 border-l border-border/40 min-w-0">
                    <div className="text-muted-foreground text-xs mb-0.5 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        <span>Total Issues</span>
                    </div>
                    <div className="text-xl font-semibold tabular-nums text-foreground">142</div>
                </div>
            </div>
        </div>
    )
}

