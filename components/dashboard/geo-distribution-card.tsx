 "use client"

import { MapPin } from "lucide-react"

export function GeoDistributionCard() {
    const regions = [
        { name: "North America", assets: 485, issues: 42, color: "from-purple-500 to-indigo-500" },
        { name: "Europe", assets: 328, issues: 35, color: "from-indigo-500 to-blue-500" },
        { name: "Asia Pacific", assets: 256, issues: 28, color: "from-blue-500 to-cyan-500" },
        { name: "Latin America", assets: 95, issues: 18, color: "from-cyan-500 to-teal-500" },
        { name: "Middle East", assets: 70, issues: 12, color: "from-teal-500 to-emerald-500" },
    ]

    return (
        <div className="dashboard-card min-h-[280px] h-[300px] sm:h-[310px] md:h-[310px] lg:h-[320px] animate-fade-in-left delay-100 flex flex-col">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-primary/10 rounded-lg">
                        <MapPin className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground sm:text-base truncate">Geographic Distribution</h3>
                        <p className="text-xs text-muted-foreground">Assets by region</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 px-2 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/20">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Live</span>
                </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-2 custom-scrollbar min-w-0">
                {regions.map((region, i) => (
                    <div
                        key={region.name}
                        className="group flex items-center gap-3 rounded-xl border border-border/40 bg-secondary/30 p-3 transition-all hover:-translate-y-0.5 hover:bg-secondary/50 hover:shadow-md hover:border-primary/20"
                        style={{ animationDelay: `${i * 100}ms` }}
                    >
                        <div className={`h-12 w-1.5 rounded-full bg-gradient-to-b ${region.color}`} />

                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                                <div className="text-sm font-semibold text-foreground truncate">{region.name}</div>
                                <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                                    {region.issues} issues
                                </span>
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="text-xs text-muted-foreground">{region.assets} assets</div>
                                <div className="h-1.5 w-24 bg-border/50 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full bg-gradient-to-r ${region.color}`}
                                        style={{ width: `${(region.assets / 500) * 100}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

