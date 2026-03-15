"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"

export type PulseMetric = {
  label: string
  value: number
  angle: number
  radius?: number
  glowColor: string
  href?: string
}

type BrandThreatPulseProps = {
  metrics: PulseMetric[]
}

export function BrandThreatPulse({ metrics }: BrandThreatPulseProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pulseScale, setPulseScale] = useState(1)
  const coreRingSize = 220
  const iconShellSize = 132
  const outerRings = [
    { size: 360, opacity: 0.28 },
    { size: 520, opacity: 0.2 },
  ]

  // Canvas size: 800x800 so 700x700 content has 50px margin on each side — badges no longer get clipped
  const canvasSize = 800
  const contentSize = 700
  const contentOffset = (canvasSize - contentSize) / 2 // 50

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const baseSize = canvasSize
    const minScale = 0.45

    const updateScale = () => {
      const { width, height } = element.getBoundingClientRect()
      if (!width || !height) return
      const scaleByWidth = width / baseSize
      const scaleByHeight = height / baseSize
      const nextScale = Math.min(1, Math.max(minScale, Math.min(scaleByWidth, scaleByHeight)))
      setPulseScale(Number(nextScale.toFixed(3)))
    }

    updateScale()

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateScale)
      return () => window.removeEventListener("resize", updateScale)
    }

    const observer = new ResizeObserver(updateScale)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[400px] max-h-[70vh] max-w-[800px] overflow-hidden"
    >
      <div
        className="absolute left-1/2 top-1/2"
        style={{
          width: `${canvasSize}px`,
          height: `${canvasSize}px`,
          transform: `translate(-50%, -50%) scale(${pulseScale})`,
          transformOrigin: "center center",
        }}
      >
        {/* 700x700 content centered inside 800x800 canvas so badges have 50px margin and don't get clipped */}
        <div
          className="absolute overflow-visible"
          style={{
            left: `${contentOffset}px`,
            top: `${contentOffset}px`,
            width: `${contentSize}px`,
            height: `${contentSize}px`,
          }}
        >
        <div className="absolute inset-0 overflow-visible pointer-events-none">
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[120px]"
            style={{ background: "linear-gradient(135deg, rgba(124,91,200,0.12), rgba(125,95,168,0.08), rgba(54,39,102,0.16))" }}
          />
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full blur-[100px]"
            style={{ background: "linear-gradient(135deg, rgba(125,95,168,0.1), rgba(124,91,200,0.1), rgba(22,15,57,0.12))" }}
          />
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full blur-[80px]"
            style={{ background: "linear-gradient(135deg, rgba(124,91,200,0.18), rgba(125,95,168,0.12), rgba(54,39,102,0.12))" }}
          />
        </div>

        {outerRings.map((ring) => (
          <div
            key={ring.size}
            className="absolute top-1/2 left-1/2 rounded-full border -translate-x-1/2 -translate-y-1/2"
            style={{
              width: `${ring.size}px`,
              height: `${ring.size}px`,
              borderColor: `rgba(125, 95, 168, ${ring.opacity})`,
              borderWidth: "2px",
            }}
          >
            <div
              className="absolute inset-0 rounded-full"
              style={{
                boxShadow: `0 0 24px rgba(125, 95, 168, ${ring.opacity * 0.6})`,
              }}
            />
          </div>
        ))}

        <div className="absolute inset-0 z-5 pointer-events-none">
          <div className="pulse-blob-field">
            <div className="pulse-blob-orbit pulse-blob-orbit--a">
              <div className="pulse-blob pulse-blob--a" />
            </div>
            <div className="pulse-blob-orbit pulse-blob-orbit--b">
              <div className="pulse-blob pulse-blob--b" />
            </div>
            <div className="pulse-blob-orbit pulse-blob-orbit--c">
              <div className="pulse-blob pulse-blob--c" />
            </div>
            <div className="pulse-blob-glow" />
          </div>
        </div>

        <div className="absolute inset-0 z-10 pointer-events-none">
          <div
            className="absolute top-1/2 left-1/2 flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
            style={{ width: `${coreRingSize}px`, height: `${coreRingSize}px` }}
          >
            <div className="absolute inset-0 rounded-full border border-white/10" />
            <div
              className="relative flex items-center justify-center"
              style={{ width: `${iconShellSize}px`, height: `${iconShellSize}px` }}
            >
              <div className="absolute inset-0 bg-transparent rounded-full shadow-[inset_0_0_40px_rgba(124,91,200,0.14)]" />
              <svg
                viewBox="0 0 24 24"
                className="brand-shield-icon relative z-10 drop-shadow-[0_0_15px_rgba(124,91,200,0.5)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="brand-shield-gradient" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="oklch(0.98 0 0)" stopOpacity="0.9" />
                    <stop offset="45%" stopColor="#7d5fa8" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#7C5BC8" stopOpacity="0.85" />
                  </linearGradient>
                </defs>
                <path
                  d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
                  fill="url(#brand-shield-gradient)"
                  stroke="url(#brand-shield-gradient)"
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="absolute inset-0 z-15 pointer-events-none">
          <svg className="w-full h-full opacity-20">
            <circle
              cx="50%"
              cy="50%"
              r="290"
              fill="none"
              stroke="url(#orbit-gradient)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <defs>
              <linearGradient id="orbit-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7C5BC8" stopOpacity="0" />
                <stop offset="50%" stopColor="#7C5BC8" stopOpacity="1" />
                <stop offset="100%" stopColor="#7C5BC8" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {metrics.map((metric) => {
          // Position badges by percentage of content box so they scale with container and never get cut
          const radiusPercent = 36 // slightly more spread out; stays inside ~10%–90%
          const angleRad = (metric.angle * Math.PI) / 180
          const xPercent = 50 + radiusPercent * Math.cos(angleRad)
          const yPercent = 50 + radiusPercent * Math.sin(angleRad)

          const pill = (
            <div
              className="glass-card px-6 py-3.5 rounded-full border-2 shadow-2xl relative overflow-hidden cursor-pointer hover:scale-105 transition-all duration-[300ms]"
              style={{
                borderColor: metric.glowColor,
                boxShadow: `0 0 20px ${metric.glowColor}40, 0 10px 40px -10px ${metric.glowColor}60`,
              }}
            >
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 rounded-full transition-opacity duration-[350ms]"
                style={{
                  boxShadow: `inset 0 0 20px ${metric.glowColor}30`,
                  background: `linear-gradient(135deg, ${metric.glowColor}10, transparent)`,
                }}
              />
              <div className="flex items-center gap-3 relative z-10">
                <div className="text-3xl font-medium tracking-tight shrink-0" style={{ color: metric.glowColor }}>
                  {metric.value}
                </div>
                <div className="text-xs text-muted-foreground font-regular whitespace-nowrap">
                  {metric.label}
                </div>
              </div>
            </div>
          )

          return (
            <div
              key={metric.label}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 z-20 group"
              style={{
                left: `${xPercent}%`,
                top: `${yPercent}%`,
              }}
            >
              <div
                className="absolute top-1/2 left-1/2 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent -z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none origin-left"
                style={{
                  transform: `rotate(${metric.angle - 180}deg) translateX(50%)`,
                  width: "180px",
                }}
              />
              {metric.href ? (
                <Link href={metric.href} className="block">
                  {pill}
                </Link>
              ) : (
                pill
              )}
            </div>
          )
        })}
        </div>
      </div>
    </div>
  )
}
