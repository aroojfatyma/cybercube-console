"use client"

import { TrendingUp, ArrowUpRight } from "lucide-react"

export function LatestIssuesCard() {
    const issues = [
        { label: "Critical", value: "8", width: "35%", color: "bg-red-500" },
        { label: "High", value: "15", width: "55%", color: "bg-orange-500" },
        { label: "Medium", value: "23", width: "75%", color: "bg-yellow-500" },
    ]

    return (
        <div className="dashboard-card h-full animate-fade-in-up delay-400 flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-primary/10 rounded-md">
                        <TrendingUp className="w-4 h-4 text-primary" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">Latest Issues</h3>
                </div>
                <span className="text-xs text-muted-foreground">Last 30 days</span>
            </div>

            <div className="space-y-5 flex-1">
                {issues.map((item) => (
                    <div key={item.label} className="space-y-1.5 group">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground group-hover:text-foreground transition-colors">{item.label}</span>
                            <span className="font-semibold text-foreground">{item.value}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-1000 ease-out ${item.color} shadow-sm`}
                                style={{ width: item.width }}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Issue velocity</span>
                <div className="flex items-center gap-1 text-cyan-500 font-medium bg-cyan-500/10 px-2 py-0.5 rounded-full">
                    <ArrowUpRight className="h-3 w-3" />
                    <span>+6% vs prior period</span>
                </div>
            </div>
        </div>
    )
}
