 "use client"

import { useEffect, useState } from "react"

export function ConnectionBeams() {
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    if (!mounted) return null

    // Coordinates based on 12-column grid layout
    // Sphere Visual Center: ~42% (Shifted left from 54%)
    // Right Cards Start: ~75%
    // Top Card Y: ~25%
    // Bottom Card Y: ~65%

    const beams = [
        { id: 1, x1: "42%", y1: "45%", x2: "76%", y2: "20%", delay: "0s", duration: "4s" },
        { id: 2, x1: "45%", y1: "50%", x2: "76%", y2: "25%", delay: "1s", duration: "5s" },
        { id: 3, x1: "42%", y1: "55%", x2: "76%", y2: "60%", delay: "2s", duration: "4.5s" },
        { id: 4, x1: "40%", y1: "52%", x2: "76%", y2: "65%", delay: "0.5s", duration: "5.5s" },
        // Connection to Vulnerabilities (Bottom Row)
        { id: 5, x1: "43%", y1: "60%", x2: "25%", y2: "85%", delay: "1.5s", duration: "6s" }, // Bottom Left
    ]

    return (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-visible" style={{ contain: "layout paint" }}>
            <svg className="w-full h-full" aria-hidden="true">
                <defs>
                    <linearGradient id="beam-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity="0" />
                        <stop offset="50%" stopColor="var(--primary)" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.05" />
                    </linearGradient>
                    <filter id="glow-beam">
                        <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                        <feMerge>
                            <feMergeNode in="coloredBlur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>

                {beams.map((beam) => (
                    <g key={beam.id}>
                        {/* Main Beam Line */}
                        <path
                            d={`M ${beam.x1} ${beam.y1} C ${parseFloat(beam.x1) + 10}% ${beam.y1}, ${parseFloat(beam.x2) - 10}% ${beam.y2}, ${beam.x2} ${beam.y2}`}
                            fill="none"
                            stroke="url(#beam-gradient)"
                            strokeWidth="1.5"
                            className="opacity-40"
                            filter="url(#glow-beam)"
                        >
                            <animate
                                attributeName="stroke-dasharray"
                                values="0,1000; 1000,0"
                                dur={beam.duration}
                                repeatCount="indefinite"
                            />
                            <animate
                                attributeName="opacity"
                                values="0.1;0.4;0.1"
                                dur="4s"
                                repeatCount="indefinite"
                                begin={beam.delay}
                            />
                        </path>

                        {/* Traveling Light Particle */}
                        <circle r="2" fill="var(--primary)">
                            <animateMotion
                                dur={beam.duration}
                                repeatCount="indefinite"
                                path={`M ${beam.x1} ${beam.y1} C ${parseFloat(beam.x1) + 10}% ${beam.y1}, ${parseFloat(beam.x2) - 10}% ${beam.y2}, ${beam.x2} ${beam.y2}`}
                            />
                            <animate
                                attributeName="opacity"
                                values="0;1;0"
                                dur={beam.duration}
                                repeatCount="indefinite"
                            />
                        </circle>
                    </g>
                ))}

                {/* Anchor Points on Sphere Surface (Visual) */}
                {beams.map((beam) => (
                    <circle
                        key={`anchor-${beam.id}`}
                        cx={beam.x1}
                        cy={beam.y1}
                        r="1.5"
                        fill="var(--primary)"
                        opacity="0.5"
                        className="animate-pulse"
                    />
                ))}
            </svg>
        </div>
    )
}

