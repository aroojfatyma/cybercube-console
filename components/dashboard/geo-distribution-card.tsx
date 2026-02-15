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
        <div className="dashboard-card min-h-[260px] h-[280px] sm:h-[290px] md:h-[300px] lg:h-[300px] xl:h-[320px] animate-fade-in-left delay-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 sm:p-2 bg-primary/10 rounded-lg shrink-0">
                        <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-foreground sm:text-base truncate">Geographic Distribution</h3>
                        <p className="text-xs text-muted-foreground truncate">Assets by region</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 px-2 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/20 shrink-0">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Live</span>
                </div>
            </div>

            <div className="flex-1 min-h-0 space-y-2 sm:space-y-2.5 overflow-y-auto overflow-x-hidden pr-1.5 sm:pr-2 pb-1 custom-scrollbar">
                {regions.map((region, i) => (
                    <div
                        key={region.name}
                        className="group flex items-center gap-2 sm:gap-3 rounded-xl border border-border/40 bg-secondary/30 p-2.5 sm:p-3 transition-all hover:-translate-y-0.5 hover:bg-secondary/50 hover:shadow-md hover:border-primary/20 min-w-0"
                        style={{ animationDelay: `${i * 100}ms` }}
                    >
                        <div className={`h-10 sm:h-12 w-1.5 rounded-full bg-gradient-to-b ${region.color} shrink-0`} />

                        <div className="flex-1 min-w-0 overflow-hidden">
                            <div className="flex items-center justify-between gap-2 mb-0.5 sm:mb-1">
                                <div className="text-sm font-semibold text-foreground truncate min-w-0" title={region.name}>{region.name}</div>
                                <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                                    {region.issues} issues
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="text-xs text-muted-foreground truncate min-w-0">{region.assets} assets</div>
                                <div className="h-1.5 w-16 sm:w-24 bg-border/50 rounded-full overflow-hidden shrink-0">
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

