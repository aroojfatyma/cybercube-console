"use client"

import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { NetworkSphere } from "@/components/dashboard/network-sphere"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, setCachedScans } from "@/app/issues/scans-cache"
import type { Scan } from "@/app/issues/types"

function aggregateBySeverity(scans: Scan[]) {
  const out = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const s of scans) {
    const sev = (s.issues_taxonomy?.severity ?? "").toLowerCase().trim()
    if (sev in out) (out as Record<string, number>)[sev]++
    else if (sev) out.low++
  }
  return out
}

export function NetworkViz() {
    const { selectedOrganizations } = useCubeSightUI()
    const { organizations } = useOrganizations()
    const orgKey = useMemo(() => {
        if (selectedOrganizations.length !== 1) return ""
        const selectedId = selectedOrganizations[0]
        const org = organizations.find((o) => o.id === selectedId || String(o.numericId) === selectedId)
        const num = org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
        return num != null && Number.isFinite(num) ? String(num) : ""
    }, [selectedOrganizations, organizations])

    const [scans, setScans] = useState<Scan[]>([])
    const [loading, setLoading] = useState(true)
    const flowRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        const cached = getCachedScansOrDeriveFromAll(orgKey)
        if (cached != null) {
            setScans(cached)
            setLoading(false)
            return
        }
        let aborted = false
        setLoading(true)
        // Always fetch all orgs so one response fills cache "" and every org can derive from it (no refetch on org change)
        fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "default" })
            .then((res) => res.json().catch(() => ({})))
            .then((data) => {
                if (aborted) return
                const list = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.data)
                        ? data.data
                        : Array.isArray(data?.scans)
                            ? data.scans
                            : []
                setCachedScans("", list)
                const forOrg = orgKey ? list.filter((s) => s.orgId === Number(orgKey)) : list
                if (orgKey) setCachedScans(orgKey, forOrg)
                setScans(forOrg)
            })
            .finally(() => { if (!aborted) setLoading(false) })
        return () => { aborted = true }
    }, [orgKey])

    const flowNodes = useMemo(() => {
        const counts = aggregateBySeverity(scans)
        const total = scans.length
        const format = (n: number) => (loading ? "—" : String(n))
        return [
            { label: "Total Issues", value: format(total), colorVar: "var(--primary)" },
            { label: "Critical", value: format(counts.critical), colorVar: "var(--destructive)" },
            { label: "High", value: format(counts.high), colorVar: "var(--chart-5)" },
            { label: "Medium", value: format(counts.medium), colorVar: "var(--chart-4)" },
            { label: "Low", value: format(counts.low), colorVar: "var(--chart-2)" },
            { label: "Information", value: format(counts.info), colorVar: "var(--muted-foreground)" },
        ]
    }, [scans, loading])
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
        <div className="relative flex w-full min-w-0 min-h-0 flex-col items-center justify-start pb-3 sm:pb-6 md:pb-6 lg:pb-8 pt-0 h-full overflow-hidden">
            {/* Flow row at top – Total Issues, Critical, High, etc. */}
            <div className="relative z-20 w-full max-w-full min-w-0 px-1 sm:px-2 shrink-0 overflow-x-auto overflow-y-hidden custom-scrollbar" ref={flowRef}>
                <div className="relative flex items-center min-w-0 w-full" style={{ ["--connector-stroke" as string]: `${connectorStroke}` }}>
                    {flowNodes.map((node, index) => (
                        <Fragment key={node.label}>
                            <div className="relative z-10 flex flex-col items-center shrink-0">
                                <div
                                    className="relative flex items-center justify-center rounded-full cursor-default w-9 h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 lg:w-14 lg:h-14 xl:w-16 xl:h-16 2xl:w-[72px] 2xl:h-[72px] border-2 border-border bg-card"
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
                            </div>
                            {index < flowNodes.length - 1 && (
                                <div key={`connector-${node.label}`} className="flex-1 min-w-[8px] sm:min-w-[12px] flex items-center justify-center shrink min-h-2 relative z-0">
                                    <svg className="w-full h-2 pointer-events-none text-border" viewBox="0 0 100 2" preserveAspectRatio="none">
                                        <line x1="0" y1="1" x2="100" y2="1" stroke="currentColor" strokeLinecap="round" strokeOpacity={0.6} />
                                    </svg>
                                </div>
                            )}
                        </Fragment>
                    ))}
                </div>
            </div>

            {/* Circle only – centered; flexible width and height; pointer-events-none so clicks pass through */}
            <div className="relative flex-1 flex items-center justify-center w-full min-h-0 mt-3 sm:mt-4 md:mt-5 lg:mt-6 pointer-events-none">
                <div className="relative flex items-center justify-center w-full h-full max-w-[320px] sm:max-w-[380px] md:max-w-[400px] lg:max-w-[440px] xl:max-w-[480px] max-h-full min-w-0 min-h-0 mx-auto translate-x-0 sm:translate-x-2 md:translate-x-4">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[180px] h-[180px] sm:w-[240px] sm:h-[240px] md:w-[280px] md:h-[280px] lg:w-[320px] lg:h-[320px] xl:w-[360px] xl:h-[360px] bg-primary/20 blur-[30px] sm:blur-[50px] lg:blur-[70px] rounded-full opacity-50 pointer-events-none" />
                    <div className="relative z-10 h-full max-h-full aspect-square min-w-0 min-h-0 w-auto">
                        <NetworkSphere className="absolute inset-0 bg-transparent animate-fade-in delay-200 scale-110" />
                    </div>
                </div>
            </div>
        </div>
    )
}
