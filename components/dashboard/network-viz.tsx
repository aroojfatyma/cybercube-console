"use client"

import { useEffect, useRef } from "react"
import { NetworkSphere } from "@/components/dashboard/network-sphere"

export function NetworkViz() {
    /* Severity flow row uses project theme CSS variables */
    const flowNodes = [
        { label: "Total Issues", value: "88", colorVar: "var(--primary)" },
        { label: "Critical", value: "2", colorVar: "var(--destructive)" },
        { label: "High", value: "6", colorVar: "var(--chart-5)" },
        { label: "Medium", value: "45", colorVar: "var(--chart-4)" },
        { label: "Low", value: "10", colorVar: "var(--chart-2)" },
        { label: "Information", value: "88", colorVar: "var(--muted-foreground)" },
    ]
    const flowRef = useRef<HTMLDivElement | null>(null)
    const connectorStroke = 0.6

    useEffect(() => {
        const container = flowRef.current
        if (!container) return

        const segments = Array.from(container.querySelectorAll<SVGLineElement>(".connector-stream"))
        if (!segments.length) return

        let index = 0
        let timeoutId: number
        const duration = 2200
        const pause = 600

        const animateNext = () => {
            segments.forEach((segment) => segment.classList.remove("stream-animate"))
            const current = segments[index]
            if (!current) return

            current.classList.add("stream-animate")
            index = (index + 1) % segments.length
            timeoutId = window.setTimeout(animateNext, duration + pause)
        }

        animateNext()

        return () => {
            window.clearTimeout(timeoutId)
        }
    }, [])

    return (
        <div className="relative flex w-full min-w-0 flex-col items-center justify-start pb-3 sm:pb-6 md:pb-6 lg:pb-8 pt-0 h-full">
            {/* Flow row at top – Total Issues, Critical, High, etc. */}
            <div className="relative z-20 w-full max-w-full min-w-0 px-1 sm:px-2 md:max-w-[360px] lg:max-w-[420px] xl:max-w-[480px] 2xl:max-w-[520px] mx-auto shrink-0 overflow-x-auto overflow-y-visible" ref={flowRef}>
                <div className="relative flex items-center justify-between min-w-[260px] sm:min-w-0" style={{ ["--connector-stroke" as string]: `${connectorStroke}` }}>
                    <svg
                        className="connector-svg pointer-events-none absolute left-0 right-0 top-1/2 h-2 -translate-y-1/2 overflow-visible"
                        viewBox="0 0 100 2"
                        preserveAspectRatio="none"
                    >
                        <defs>
                            <filter id="glow-line">
                                <feGaussianBlur stdDeviation="2" result="coloredBlur" />
                                <feMerge>
                                    <feMergeNode in="coloredBlur" />
                                    <feMergeNode in="SourceGraphic" />
                                </feMerge>
                            </filter>
                        </defs>
                        <line className="connector-base" x1="0" y1="1" x2="100" y2="1" />
                        <line
                            className="connector-stream"
                            x1="0"
                            y1="1"
                            x2="100"
                            y2="1"
                            style={{ ["--stream-color" as string]: "color-mix(in srgb, var(--primary) 85%, transparent)" }}
                        />
                    </svg>

                    {flowNodes.map((node, index) => (
                        <div key={node.label} className="relative z-10 flex flex-col items-center group shrink-0">
                            <div
                                className="relative flex items-center justify-center rounded-full transition-transform duration-500 hover:scale-105 cursor-default w-9 h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 lg:w-14 lg:h-14 xl:w-16 xl:h-16 2xl:w-[72px] 2xl:h-[72px] border-2 border-border bg-card"
                                style={{
                                    ["--severity-color" as string]: node.colorVar,
                                    boxShadow: "0 0 16px color-mix(in srgb, var(--severity-color) 18%, transparent)",
                                }}
                            >
                                <div className="absolute inset-[2px] sm:inset-[3px] md:inset-[4px] xl:inset-[6px] rounded-full border border-border bg-card/80" />
                                <div className="relative z-10 flex flex-col items-center justify-center text-center">
                                    <span className="text-[10px] sm:text-xs md:text-sm lg:text-base font-semibold tabular-nums text-card-foreground" style={{ color: node.colorVar }}>
                                        {node.value}
                                    </span>
                                    <span className="mt-0.5 text-[5px] sm:text-[6px] md:text-[8px] lg:text-[9px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
                                        {node.label}
                                    </span>
                                </div>
                            </div>

                            {index < flowNodes.length - 1 && (
                                <svg
                                    className="severity-signal absolute left-full top-1/2 h-2 w-6 -translate-y-1/2 -ml-0.5 text-border"
                                    viewBox="0 0 24 4"
                                    preserveAspectRatio="none"
                                >
                                    <line x1="0" y1="2" x2="20" y2="2" stroke="currentColor" strokeLinecap="round" strokeDasharray="2 2" strokeOpacity={0.6} />
                                </svg>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Circle only – centered, a bit lower, nudge right for visual balance; smaller on small laptops */}
            <div className="relative flex-1 flex items-center justify-center w-full min-h-0 mt-3 sm:mt-4 md:mt-5 lg:mt-6">
                <div className="relative flex items-center justify-center w-full max-w-[320px] sm:max-w-[380px] md:max-w-[400px] lg:max-w-[440px] xl:max-w-[480px] min-w-0 mx-auto translate-x-0 sm:translate-x-2 md:translate-x-4">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[180px] h-[180px] sm:w-[240px] sm:h-[240px] md:w-[280px] md:h-[280px] lg:w-[320px] lg:h-[320px] xl:w-[360px] xl:h-[360px] bg-primary/20 blur-[30px] sm:blur-[50px] lg:blur-[70px] rounded-full opacity-50 pointer-events-none" />
                    <div className="relative z-10 aspect-square w-full">
                        <NetworkSphere className="absolute inset-0 bg-transparent animate-fade-in delay-200 scale-110" />
                    </div>
                </div>
            </div>
        </div>
    )
}
