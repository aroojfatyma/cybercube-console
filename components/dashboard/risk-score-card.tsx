 "use client"

import { ArrowUp } from "lucide-react"

export function RiskScoreCard() {
    return (
        <div className="dashboard-card min-h-[220px] h-[240px] sm:h-[260px] md:h-[260px] lg:h-[280px] animate-fade-in-up">
            <div className="flex items-center justify-between mb-3 sm:mb-4 md:mb-4 lg:mb-5">
                <h3 className="text-sm font-semibold text-foreground sm:text-base">Risk Score</h3>
                <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-md">Priority</span>
            </div>

            <div className="flex items-center justify-center relative min-w-0">
                <div className="relative w-full max-w-[140px] sm:max-w-[160px] md:max-w-[170px] lg:max-w-[180px] aspect-square">

                    {/* Outer glow ring */}
                    <div className="absolute inset-0 rounded-full bg-primary/5 blur-3xl animate-pulse-glow" />

                    <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full -rotate-90 drop-shadow-xl">
                        <defs>
                            <linearGradient id="riskGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="oklch(0.6 0.2 20)" /> {/* Red */}
                                <stop offset="50%" stopColor="oklch(0.7 0.18 50)" /> {/* Orange */}
                                <stop offset="100%" stopColor="oklch(0.75 0.15 85)" /> {/* Yellow/Green */}
                            </linearGradient>
                        </defs>

                        {/* Background Track */}
                        <circle
                            cx="100"
                            cy="100"
                            r="78"
                            fill="none"
                            stroke="currentColor"
                            className="text-muted/30 dark:text-muted/10"
                            strokeWidth="8"
                        />

                        {/* Progress Arc */}
                        <circle
                            cx="100"
                            cy="100"
                            r="78"
                            fill="none"
                            stroke="url(#riskGradient)"
                            strokeWidth="8"
                            strokeDasharray="490"
                            strokeDashoffset="138"
                            strokeLinecap="round"
                            className="animate-draw-circle-fast"
                        />

                        {/* Decorative Ticks */}
                        {[...Array(12)].map((_, i) => (
                            <rect
                                key={i}
                                x="99"
                                y="10"
                                width="2"
                                height="6"
                                rx="1"
                                fill="currentColor"
                                className="text-muted-foreground/30"
                                transform={`rotate(${i * 30} 100 100)`}
                            />
                        ))}
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-10">
                        <div className="relative group cursor-default">
                            <span className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums text-foreground group-hover:scale-105 transition-transform duration-300 inline-block">72</span>
                            <ArrowUp className="absolute -right-5 top-1.5 h-5 w-5 text-destructive animate-bounce" />
                        </div>
                        <span className="text-xs text-muted-foreground mt-1.5 bg-secondary/80 px-2 py-0.5 rounded-full">0 – 100</span>
                        <span className="text-sm font-medium text-orange-500 mt-2 px-2.5 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20">Moderate Risk</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

