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
        <div className="relative flex w-full flex-col items-center justify-start pb-8 pt-0 h-full">
            {/* Flow row at top – Total Issues, Critical, High, etc. */}
            <div className="relative z-20 w-full max-w-[520px] px-2 mx-auto shrink-0" ref={flowRef}>
                <div className="relative flex items-center justify-between" style={{ ["--connector-stroke" as string]: `${connectorStroke}` }}>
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
                        <div key={node.label} className="relative z-10 flex flex-col items-center group">
                            <div
                                className="relative flex items-center justify-center rounded-full transition-transform duration-500 hover:scale-110 cursor-default"
                                style={{
                                    width: 72,
                                    height: 72,
                                    ["--severity-color" as string]: node.colorVar,
                                }}
                            >
                                <div
                                    className="absolute inset-0 rounded-full border-[3px] opacity-80 border-[var(--severity-color)]"
                                    style={{ boxShadow: "0 0 32px color-mix(in srgb, var(--severity-color) 40%, transparent)" }}
                                />
                                <div
                                    className="absolute inset-[8px] rounded-full border border-white/70 bg-white/90 shadow-[inset_0_0_12px_rgba(255,255,255,0.65)] dark:border-white/10 dark:bg-slate-950/90 backdrop-blur-sm dark:bg-card/90"
                                    style={{ borderColor: "color-mix(in srgb, var(--severity-color) 70%, transparent)" }}
                                />
                                <div className="relative z-10 flex flex-col items-center justify-center text-center text-[var(--severity-color)]">
                                    <span className="text-base font-bold tabular-nums">
                                        {node.value}
                                    </span>
                                    <span className="mt-0.5 text-[9px] font-bold leading-tight uppercase tracking-wider opacity-80">
                                        {node.label}
                                    </span>
                                </div>
                            </div>

                            {index < flowNodes.length - 1 && (
                                <svg
                                    className="severity-signal absolute left-full top-1/2 h-2 w-6 -translate-y-1/2 -ml-0.5"
                                    viewBox="0 0 24 4"
                                    preserveAspectRatio="none"
                                    style={{ color: node.colorVar }}
                                >
                                    <line x1="0" y1="2" x2="20" y2="2" stroke="currentColor" strokeLinecap="round" strokeDasharray="2 2" strokeOpacity={0.8} />
                                </svg>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Circle only – centered, a bit lower, nudge right for visual balance */}
            <div className="relative flex-1 flex items-center justify-center w-full min-h-0 mt-6">
                <div className="relative flex items-center justify-center w-full max-w-[400px] mx-auto translate-x-4">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] bg-primary/20 blur-[70px] rounded-full opacity-50 pointer-events-none" />
                    <div className="relative z-10 aspect-square w-full">
                        <NetworkSphere className="absolute inset-0 bg-transparent animate-fade-in delay-200 scale-110" />
                    </div>
                </div>
            </div>
        </div>
    )
}
