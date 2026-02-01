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
        <div className="relative flex w-full min-w-0 flex-col items-center justify-start pb-4 sm:pb-8 pt-0 h-full">
            {/* Flow row at top – Total Issues, Critical, High, etc. */}
            <div className="relative z-20 w-full max-w-full min-w-0 px-1 sm:px-2 md:max-w-[420px] lg:max-w-[480px] xl:max-w-[520px] mx-auto shrink-0 overflow-x-auto overflow-y-visible" ref={flowRef}>
                <div className="relative flex items-center justify-between min-w-[280px] sm:min-w-0" style={{ ["--connector-stroke" as string]: `${connectorStroke}` }}>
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
                                className="relative flex items-center justify-center rounded-full transition-transform duration-500 hover:scale-105 cursor-default w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 lg:w-[72px] lg:h-[72px] border-2 border-border bg-card"
                                style={{
                                    ["--severity-color" as string]: node.colorVar,
                                    boxShadow: "0 0 16px color-mix(in srgb, var(--severity-color) 18%, transparent)",
                                }}
                            >
                                <div className="absolute inset-[3px] sm:inset-[4px] lg:inset-[6px] rounded-full border border-border bg-card/80" />
                                <div className="relative z-10 flex flex-col items-center justify-center text-center">
                                    <span className="text-xs sm:text-sm md:text-base font-semibold tabular-nums text-card-foreground" style={{ color: node.colorVar }}>
                                        {node.value}
                                    </span>
                                    <span className="mt-0.5 text-[6px] sm:text-[7px] md:text-[9px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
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

            {/* Circle only – centered, a bit lower, nudge right for visual balance */}
            <div className="relative flex-1 flex items-center justify-center w-full min-h-0 mt-4 sm:mt-6">
                <div className="relative flex items-center justify-center w-full max-w-[420px] sm:max-w-[440px] lg:max-w-[480px] min-w-0 mx-auto translate-x-0 sm:translate-x-4">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[220px] h-[220px] sm:w-[300px] sm:h-[300px] lg:w-[360px] lg:h-[360px] bg-primary/20 blur-[40px] sm:blur-[60px] lg:blur-[80px] rounded-full opacity-50 pointer-events-none" />
                    <div className="relative z-10 aspect-square w-full">
                        <NetworkSphere className="absolute inset-0 bg-transparent animate-fade-in delay-200 scale-110" />
                    </div>
                </div>
            </div>
        </div>
    )
}
