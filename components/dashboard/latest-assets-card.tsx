"use client"

import Link from "next/link"
import { Package } from "lucide-react"

export function LatestAssetsCard() {
    const assets = [
        { label: "Domains", value: "24", width: "80%", color: "bg-primary", tab: "domains" as const },
        { label: "Hostnames", value: "18", width: "60%", color: "bg-indigo-400", tab: "hosts" as const },
        { label: "IPs", value: "30", width: "100%", color: "bg-blue-400", tab: "ips" as const },
        { label: "Open Ports", value: "12", width: "40%", color: "bg-cyan-400", tab: "portsServices" as const },
    ]

    return (
        <div className="dashboard-card h-full animate-fade-in-up delay-300">
            <div className="flex items-center justify-between mb-6">
                <Link href="/assets" className="flex items-center gap-2 group/title">
                    <div className="p-1.5 bg-primary/10 rounded-md">
                        <Package className="w-4 h-4 text-primary" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground group-hover/title:text-primary transition-colors">Latest Assets</h3>
                </Link>
                <span className="text-xs text-muted-foreground">Last 7 days</span>
            </div>

            <div className="space-y-5">
                {assets.map((item) => (
                    <Link key={item.label} href={`/assets?tab=${item.tab}`} className="block space-y-1.5 group hover:opacity-90 transition-opacity">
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
        </div>
    )
}
