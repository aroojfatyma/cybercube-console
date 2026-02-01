"use client"

import { Package } from "lucide-react"

export function LatestAssetsCard() {
    const assets = [
        { label: "Domains", value: "24", width: "80%", color: "bg-primary" },
        { label: "Subdomains", value: "18", width: "60%", color: "bg-indigo-400" },
        { label: "IPs", value: "30", width: "100%", color: "bg-blue-400" },
        { label: "Cloud Assets", value: "12", width: "40%", color: "bg-cyan-400" },
    ]

    return (
        <div className="dashboard-card h-full animate-fade-in-up delay-300">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-primary/10 rounded-md">
                        <Package className="w-4 h-4 text-primary" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">Latest Assets</h3>
                </div>
                <span className="text-xs text-muted-foreground">Last 7 days</span>
            </div>

            <div className="space-y-5">
                {assets.map((item) => (
                    <div key={item.label} className="space-y-1.5 group">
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
                    </div>
                ))}
            </div>
        </div>
    )
}
