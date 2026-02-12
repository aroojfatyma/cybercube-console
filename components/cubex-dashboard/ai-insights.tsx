"use client"

import { useEffect, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Sparkles, Zap } from "lucide-react"

type AIInsightsProps = {
  /** Main insight text (e.g. from AI summary or static fallback) */
  insightText: string
  /** Optional sparkline data points (e.g. last 7 values). If provided, canvas draws a small chart. */
  sparklineData?: number[]
  onGenerateSummary?: () => void
  isGenerating?: boolean
}

export function AIInsights({
  insightText,
  sparklineData = [20, 35, 28, 45, 38, 50, 42],
  onGenerateSummary,
  isGenerating = false,
}: AIInsightsProps) {
  const chartRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = chartRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const data = sparklineData.length ? sparklineData : [0]
    canvas.width = 300
    canvas.height = 60

    let progress = 0

    function animate() {
      if (!ctx || !canvas) return

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const spacing = canvas.width / (data.length - 1 || 1)
      const maxValue = Math.max(...data, 1)

      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
      gradient.addColorStop(0, "oklch(0.65 0.25 285 / 0.3)")
      gradient.addColorStop(1, "oklch(0.65 0.25 285 / 0.05)")

      ctx.beginPath()
      ctx.moveTo(0, canvas.height)

      for (let i = 0; i < data.length; i++) {
        const x = i * spacing
        const y = canvas.height - (data[i] / maxValue) * canvas.height * Math.min(progress / 100, 1)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }

      ctx.lineTo(canvas.width, canvas.height)
      ctx.closePath()
      ctx.fillStyle = gradient
      ctx.fill()

      ctx.beginPath()
      for (let i = 0; i < data.length; i++) {
        const x = i * spacing
        const y = canvas.height - (data[i] / maxValue) * canvas.height * Math.min(progress / 100, 1)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = "oklch(0.65 0.25 285)"
      ctx.lineWidth = 2
      ctx.stroke()

      if (progress < 100) {
        progress += 2
        requestAnimationFrame(animate)
      }
    }

    animate()
  }, [sparklineData])

  return (
    <Card className="glass-card p-5 relative overflow-visible group border-purple-500/30 shadow-[0_0_30px_-10px_rgba(168,85,247,0.15)] h-full w-full min-h-0 flex flex-col">
      <div className="absolute inset-0 bg-gradient-to-b from-purple-500/5 to-transparent opacity-50" />
      <div className="absolute -top-32 -right-32 w-80 h-80 bg-primary/15 rounded-full blur-[100px]" />

      <div className="absolute top-10 right-10 w-32 h-32 opacity-20 pointer-events-none">
        <div className="absolute inset-0 border-2 border-primary/30 rounded-full animate-spin" style={{ animationDuration: "30s" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <Zap className="h-8 w-8 text-primary animate-pulse" />
        </div>
      </div>

      <div className="absolute top-4 right-4 z-20">
        {onGenerateSummary && (
          <button
            type="button"
            onClick={onGenerateSummary}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/20 px-2.5 py-1 text-xs font-medium text-primary-foreground shadow-[0_0_10px_rgba(168,85,247,0.2)] transition-all duration-[350ms] hover:bg-primary/30 disabled:opacity-60 disabled:pointer-events-none"
          >
            {isGenerating ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" />
                AI Summary
              </>
            )}
          </button>
        )}
      </div>

      <div className="relative z-10 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-primary/20 backdrop-blur-sm border border-primary/30">
            <Sparkles className="h-5 w-5 text-primary animate-pulse" />
          </div>
          <h3 className="text-lg font-semibold">AI Insights</h3>
        </div>

        <div className="mb-4 rounded-lg overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background/10 z-10 pointer-events-none" />
          <canvas ref={chartRef} className="w-full h-[60px]" />
        </div>

        <div className="space-y-4">
          <p className="text-base text-foreground/95 leading-relaxed font-semibold">
            Automated intelligence on emerging risk patterns.
          </p>

          <div className="p-3.5 rounded-lg bg-secondary/50 border border-border/50 backdrop-blur-sm hover:bg-secondary/60 hover:border-border/70 transition-all duration-[350ms]">
            <p className="text-sm leading-relaxed text-foreground/90 font-medium">
              {insightText}
            </p>
          </div>
        </div>
      </div>
    </Card>
  )
}
