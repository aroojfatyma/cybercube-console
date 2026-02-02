 "use client"

import { ArrowUp } from "lucide-react"

export function RiskScoreCard() {
    return (
        <div className="dashboard-card min-h-[200px] h-[220px] sm:h-[240px] md:h-[250px] lg:h-[260px] xl:h-[280px] animate-fade-in-up">
            <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2 md:mb-3 lg:mb-4 xl:mb-5 min-w-0">
                <h3 className="text-[11px] sm:text-xs md:text-sm lg:text-base font-semibold text-foreground truncate min-w-0">Risk Score</h3>
                <span className="text-[9px] sm:text-[10px] md:text-xs text-muted-foreground bg-secondary px-1 sm:px-1.5 md:px-2 py-0.5 sm:py-1 rounded-md shrink-0 whitespace-nowrap">Priority</span>
            </div>

            <div className="flex items-center justify-center relative min-w-0">
                <div className="relative w-full max-w-[100px] sm:max-w-[120px] md:max-w-[160px] lg:max-w-[180px] aspect-square">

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
                            <span className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums text-foreground group-hover:scale-105 transition-transform duration-300 inline-block">72</span>
                            <ArrowUp className="absolute -right-2 sm:-right-2.5 md:-right-3 top-0.5 sm:top-1 h-2.5 w-2.5 sm:h-3 sm:w-3 md:h-3.5 md:w-3.5 text-destructive animate-bounce" />
                        </div>
                        <span className="text-[8px] sm:text-[9px] md:text-[10px] text-muted-foreground mt-0.5 sm:mt-1 bg-secondary/80 px-1 sm:px-1.5 py-0.5 rounded-full">0 – 100</span>
                        <span className="text-[8px] sm:text-[9px] md:text-[10px] font-medium text-orange-500 mt-0.5 sm:mt-1 px-1 sm:px-1.5 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/20 whitespace-nowrap max-w-full truncate">Moderate Risk</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

