"use client"

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { Plus_Jakarta_Sans } from "next/font/google"
import { useTheme } from "next-themes"
import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  ChevronDown,
  Check,
  Database,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Settings,
} from "lucide-react"
import type { LandscapeData } from "@/app/cubeintel/components/threat-landscape/types"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"
import { OrganizationSwitchDialog } from "@/components/organization-switch-dialog"
import { ProfileMenu } from "@/components/profile-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useLeakCounts } from "@/hooks/use-leak-counts"
import { useOrganizations } from "@/hooks/use-organizations"
import { ThreatHubUIProvider, useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats } from "@/hooks/use-threats"
import { resolveCubeSightDateRange, type CubeSightDateFilterMode } from "@/lib/cubesight-timeline"
import { cn, fetchWithAuth } from "@/lib/utils"

const dashboardFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
})

type Status = "loading" | "live" | "empty" | "error"

type ProductCard = {
  title: string
  subtitle: string
  href?: string
  icon: LucideIcon
  iconTone: string
  chartColor: string
  metricLabel: string
  metricValue: string
  status: Status
  comingSoon?: boolean
  chartPoints?: number[]
  trend: {
    value: string
    direction: "up" | "down" | "flat"
    label: string
  }
  supportingMetrics: Array<{
    label: string
    value: string
  }>
}

type AttentionCard = {
  title: string
  description: string
  href: string
  icon: LucideIcon
  value: string
  details?: Array<{
    label: string
    value: string
  }>
  tone: string
  status: Status
}

const DAY_MS = 24 * 60 * 60 * 1000

const timeFrameOptions: Array<{ value: CubeSightDateFilterMode; label: string }> = [
  { value: "last24", label: "Last 24 hours" },
  { value: "last7", label: "Last 7 days" },
  { value: "last30", label: "Last 30 days" },
  { value: "last90", label: "Last 90 days" },
  { value: "last365", label: "Last year" },
  { value: "custom", label: "Custom range" },
]

const timeFrameQuickOptions: Array<{ value: CubeSightDateFilterMode; label: string }> = [
  { value: "last24", label: "24H" },
  { value: "last7", label: "7D" },
  { value: "last30", label: "30D" },
  { value: "last90", label: "90D" },
  { value: "last365", label: "1Y" },
  { value: "custom", label: "Custom" },
]

const timeFrameTrendLabels: Record<CubeSightDateFilterMode, string> = {
  last24: "vs selected 24H",
  last7: "vs selected 7D",
  last30: "vs selected 30D",
  last90: "vs selected 90D",
  last365: "vs selected 1Y",
  custom: "vs custom range",
}

const severityOrder = ["Critical", "High", "Medium", "Low", "Informational"] as const
const severityColors: Record<(typeof severityOrder)[number], string> = {
  Critical: "bg-destructive",
  High: "bg-primary",
  Medium: "bg-primary/70",
  Low: "bg-primary/45",
  Informational: "bg-muted-foreground/50",
}

const formatNumber = (value: number | null | undefined) => {
  const safeValue = Number(value ?? 0)
  return Number.isFinite(safeValue) ? new Intl.NumberFormat("en-US").format(safeValue) : "0"
}

const formatLabel = (value: string) =>
  value
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())

const parseDateStart = (dateString: string) => {
  const [year, month, day] = dateString.split("-").map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1).getTime()
}

const parseDateEnd = (dateString: string) => {
  const [year, month, day] = dateString.split("-").map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1, 23, 59, 59, 999).getTime()
}

function resolveDashboardTimeFrame(
  mode: CubeSightDateFilterMode,
  customStartDate: string,
  customEndDate: string,
) {
  const { startDate, endDate } = resolveCubeSightDateRange(mode, customStartDate, customEndDate)
  const now = Date.now()
  const fromMs = mode === "last24" ? now - DAY_MS : parseDateStart(startDate)
  const toMs = mode === "last24" ? now : parseDateEnd(endDate)

  return {
    startDate,
    endDate,
    fromMs,
    toMs,
  }
}

const incidentTypeDisplayLabels: Record<string, string> = {
  "brand-impersonation": "Brand Impersonation",
  "vvip-impersonation": "VVIP Impersonation",
  "google-ad": "Google Ads",
  "google-ads": "Google Ads",
  "social-media-ad": "Social Media Ads",
  "social-media-ads": "Social Media Ads",
  "exposed-doc": "Exposed Docs",
  "exposed-docs": "Exposed Docs",
  "exposed-email": "Exposed Emails",
  "exposed-emails": "Exposed Emails",
  "exposed-repository": "Exposed Repositories",
  "exposed-repositories": "Exposed Repositories",
  "exposed-bucket": "Exposed Buckets",
  "exposed-buckets": "Exposed Buckets",
  "exposed-paste": "Exposed Pastes",
  "exposed-pastes": "Exposed Pastes",
  phishing: "Phishing",
  "bogus-site": "Bogus Site",
  "clone-site": "Clone Site",
  "fake-survey": "Fake Survey",
  "malicious-redirect": "Malicious Redirect",
  "fake-hiring": "Fake Hiring",
  "rogue-app": "Rogue Apps",
  "rogue-apps": "Rogue Apps",
  "lead-generation": "Lead Generation",
  "email-fraud": "Email Fraud",
}

function formatIncidentTypeLabel(type: string) {
  const normalized = type.trim().toLowerCase()
  return incidentTypeDisplayLabels[normalized] ?? formatLabel(normalized)
}

const getStatus = (loading: boolean, error: string | null | undefined, hasData: boolean): Status => {
  if (loading) return "loading"
  if (error) return "error"
  return hasData ? "live" : "empty"
}

function getTrend(current: number, previous: number, label = "vs selected range"): ProductCard["trend"] {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) {
    return { value: "0%", direction: "flat", label }
  }

  if (previous <= 0) {
    if (current <= 0) return { value: "0%", direction: "flat", label }
    return { value: "100%", direction: "up", label }
  }

  const change = ((current - previous) / previous) * 100
  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat"
  return {
    value: `${Math.abs(Math.round(change))}%`,
    direction,
  label,
  }
}

function getTrendFromSeries(points: number[] | undefined, label?: string) {
  if (!points || points.length < 2) return getTrend(0, 0, label)
  const midpoint = Math.max(1, Math.floor(points.length / 2))
  const previous = points.slice(0, midpoint).reduce((sum, value) => sum + value, 0)
  const current = points.slice(midpoint).reduce((sum, value) => sum + value, 0)
  return getTrend(current, previous, label)
}

function topEntries(record: Record<string, number>, limit = 4) {
  return Object.entries(record)
    .map(([label, value]) => ({ label: formatLabel(label), value: Number(value || 0) }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    .slice(0, limit)
}

function aggregateBy<T>(items: T[], getKey: (item: T) => string | undefined | null) {
  return items.reduce<Record<string, number>>((acc, item) => {
    const key = getKey(item)?.trim() || "Unknown"
    acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {})
}

function BrandMark() {
  const { theme } = useTheme()

  return (
    <Link href="/" className="flex min-w-0 items-center gap-3">
      <Image
        src="/cybercube-logo-console.svg"
        alt="CyberCube"
        width={199}
        height={84}
        className="h-10 w-auto transition-all"
        style={
          theme === "cyber-light"
            ? {
                filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
              }
            : undefined
        }
        priority
      />
    </Link>
  )
}

function CommandCenterHeader() {
  const { organizations, refetchOrganizations } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useCubeSightUI()
  const [orgDialogOpen, setOrgDialogOpen] = useState(false)

  const organizationOptions = useMemo(
    () =>
      organizations
        .map((org) => ({
          id: org.numericId ?? Number(org.id),
          name: org.name,
          domains: org.domains ?? [],
        }))
        .filter((org) => Number.isFinite(org.id)),
    [organizations],
  )

  const organizationSummary = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) {
      const selected = organizationOptions.find((org) => org.id === selectedOrganizations[0])
      return selected?.name ?? `Org #${selectedOrganizations[0]}`
    }
    return `${selectedOrganizations.length} organizations`
  }, [organizationOptions, selectedOrganizations])

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-40 border-b border-border bg-card/90 backdrop-blur-xl">
        <div className="flex h-16 w-full items-center justify-between gap-3 px-3 sm:px-4 lg:px-5">
          <BrandMark />

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="hidden h-10 w-[min(42vw,300px)] justify-between rounded-xl border-border bg-secondary/80 px-4 text-sm font-medium text-secondary-foreground hover:bg-accent/50 md:flex"
              onClick={() => setOrgDialogOpen(true)}
            >
              <span className="truncate">{organizationSummary}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              asChild
            >
              <Link href="/global-settings" aria-label="Settings">
                <Settings className="h-4 w-4" />
              </Link>
            </Button>
            <NotificationInboxPopover />
            <ProfileMenu triggerVariant="full" hideGlobalSettings />
          </div>
        </div>
      </header>
      <OrganizationSwitchDialog
        open={orgDialogOpen}
        onOpenChange={setOrgDialogOpen}
        organizations={organizationOptions}
        selectedIds={selectedOrganizations}
        onChange={setSelectedOrganizations}
        onRefetch={refetchOrganizations}
      />
    </>
  )
}

function StatusBadge({ status, liveLabel = "Live" }: { status: Status; liveLabel?: string }) {
  const config = {
    loading: {
      label: "Loading",
      className: "border-primary/20 bg-primary/10 text-primary",
      icon: Loader2,
      iconClassName: "animate-spin",
    },
    live: {
      label: liveLabel,
      className: "border-primary/20 bg-primary/10 text-primary",
      icon: Check,
      iconClassName: "",
    },
    empty: {
      label: "No data",
      className: "border-border bg-muted text-muted-foreground",
      icon: AlertTriangle,
      iconClassName: "",
    },
    error: {
      label: "Unavailable",
      className: "border-border bg-muted text-muted-foreground",
      icon: AlertTriangle,
      iconClassName: "",
    },
  }[status]
  const Icon = config.icon

  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium", config.className)}>
      <Icon className={cn("h-3 w-3", config.iconClassName)} />
      {config.label}
    </span>
  )
}

function Sparkline({ color, points }: { color: string; points?: number[] }) {
  const values = points && points.length > 1 ? points.slice(-10) : [2, 3, 2, 5, 4, 6, 5, 8, 7, 9]
  const max = Math.max(...values, 1)
  const step = 130 / Math.max(values.length - 1, 1)
  const path = values
    .map((value, index) => {
      const x = index * step + 1
      const y = 36 - (value / max) * 30
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <svg viewBox="0 0 132 40" className="h-10 w-full min-w-0" aria-hidden>
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.16"
        strokeWidth="8"
      />
      <path d={path} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  )
}

function ProductMetricCard({ card }: { card: ProductCard }) {
  const Icon = card.icon
  const trendTone =
    card.trend.direction === "down"
      ? "text-primary"
      : card.trend.direction === "up"
        ? "text-primary"
        : "text-muted-foreground"
  const trendArrow = card.trend.direction === "down" ? "↓" : card.trend.direction === "up" ? "↑" : "→"
  const cardClassName = cn(
    "group relative min-h-[260px] overflow-hidden rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm transition duration-300 2xl:p-5",
    card.comingSoon
      ? "cursor-not-allowed opacity-90"
      : "hover:-translate-y-1 hover:shadow-lg",
  )

  const content = (
    <>
      <div className="relative flex h-full flex-col">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full border", card.iconTone)}>
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-foreground">{card.title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{card.subtitle}</p>
            </div>
          </div>
          {card.comingSoon ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground" aria-label="Coming soon">
              <Lock className="h-4 w-4" />
            </span>
          ) : null}
        </div>

        {card.comingSoon ? (
          <div className="mt-auto">
            <div className="flex w-full items-center justify-center rounded-xl border border-border bg-secondary/60 px-4 py-3 text-muted-foreground" aria-label="Locked">
              <Lock className="h-4 w-4" />
            </div>
          </div>
        ) : card.status === "loading" ? (
          <BoxLoader className="min-h-[190px]" />
        ) : (
          <>
            <div className="mb-4 space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{card.metricLabel}</p>
                  <p className="mt-2 truncate text-3xl font-semibold leading-none text-foreground">{card.metricValue}</p>
                </div>
                <div className="shrink-0 pb-1 text-right">
                  <p className={cn("whitespace-nowrap text-base font-semibold leading-none", trendTone)}>
                    {trendArrow} {card.trend.value}
                  </p>
                  <p className="mt-1 whitespace-nowrap text-[11px] text-muted-foreground">{card.trend.label}</p>
                </div>
              </div>
              <div className="w-full">
                <Sparkline color={card.chartColor} points={card.chartPoints} />
              </div>
            </div>

            <div className="mt-auto space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {card.supportingMetrics.map((metric) => (
                  <div key={metric.label} className="rounded-xl border border-border bg-secondary/60 px-4 py-3">
                    <p className="truncate text-xs text-muted-foreground">{metric.label}</p>
                    <p className="mt-1 text-lg font-semibold text-primary">{metric.value}</p>
                  </div>
                ))}
              </div>
              <span className="flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors group-hover:bg-primary/80 group-active:bg-primary/70">
                Open {card.title}
              </span>
            </div>
          </>
        )}
      </div>
    </>
  )

  if (card.comingSoon || !card.href) {
    return (
      <div className={cardClassName} aria-disabled="true">
        {content}
      </div>
    )
  }

  return (
    <Link href={card.href} className={cardClassName}>
      {content}
    </Link>
  )
}

function DashboardTimeFrameFilter() {
  const {
    dateFilterMode,
    setDateFilterMode,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
  } = useCubeSightUI()
  const selectedLabel = timeFrameOptions.find((option) => option.value === dateFilterMode)?.label ?? "Custom range"

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-background/55 p-3 shadow-[0_18px_60px_-40px_hsl(var(--primary))] backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Calendar className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Time Range</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{selectedLabel}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/70 bg-secondary/40 p-1">
          {timeFrameQuickOptions.map((option) => {
            const selected = dateFilterMode === option.value

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setDateFilterMode(option.value)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-muted-foreground transition",
                  "hover:bg-background/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  selected && "bg-primary text-primary-foreground shadow-sm shadow-primary/20 hover:bg-primary hover:text-primary-foreground",
                )}
              >
                {selected ? <Check className="h-3.5 w-3.5" /> : null}
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      {dateFilterMode === "custom" ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
          <span className="text-xs font-medium text-muted-foreground">Custom dates</span>
          <Input
            type="date"
            value={customStartDate}
            max={customEndDate || undefined}
            onChange={(event) => setCustomStartDate(event.target.value)}
            aria-label="Dashboard start date"
            className="h-9 w-[150px] border-border/80 bg-secondary/70 text-sm"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={customEndDate}
            min={customStartDate || undefined}
            onChange={(event) => setCustomEndDate(event.target.value)}
            aria-label="Dashboard end date"
            className="h-9 w-[150px] border-border/80 bg-secondary/70 text-sm"
          />
        </div>
      ) : null}
    </div>
  )
}

function HeroMetaItem({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-primary">{icon}</span>
      <div className="min-w-0 leading-tight">
        <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
        <span className="block truncate text-sm font-semibold text-foreground">{value}</span>
      </div>
    </div>
  )
}

function HeroRefreshButton({
  value,
  refreshing,
  onRefresh,
}: {
  value: string
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={refreshing}
      className={cn(
        "group flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left transition",
        "hover:bg-background/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        refreshing && "cursor-wait opacity-75",
      )}
      aria-label="Refresh dashboard data"
    >
      <span className="shrink-0 text-primary">
        <RefreshCw className={cn("h-4 w-4 transition group-hover:rotate-45", refreshing && "animate-spin")} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Last Updated
        </span>
        <span className="block truncate text-sm font-semibold text-foreground">{refreshing ? "Refreshing..." : value}</span>
      </span>
    </button>
  )
}

function HeroPanel({
  selectedOrganizationLabel,
  lastUpdatedLabel,
  isRefreshing,
  onRefresh,
}: {
  selectedOrganizationLabel: string
  lastUpdatedLabel: string
  isRefreshing: boolean
  onRefresh: () => void
}) {
  const [today, setToday] = useState("today")

  useEffect(() => {
    setToday(
      new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    )
  }, [])

  return (
    <section className="relative overflow-hidden rounded-3xl border border-border bg-card px-5 py-6 shadow-sm sm:px-7 lg:px-8">
      <Image
        src="/kg.png"
        alt=""
        fill
        className="object-cover object-[72%_18%] opacity-90"
        sizes="100vw"
        priority
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--background)_0%,color-mix(in_oklch,var(--background)_94%,transparent)_38%,color-mix(in_oklch,var(--background)_56%,transparent)_72%,transparent_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_35%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_34%)]" />
      <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background to-transparent" />

      <div className="relative">
        <div className="flex max-w-3xl items-start gap-4">
          <span className="mt-1 hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-[0_18px_45px_-28px_hsl(var(--primary))] sm:flex">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl" suppressHydrationWarning>
              Cybersecurity Operations Hub
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Turning noise into tailored AI-driven intelligence — to predict, detect, and eliminate digital threats that impact your brand.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">Here's your security overview for {today}.</p>
          </div>
        </div>

        <div className="mt-7 grid gap-3 xl:grid-cols-[minmax(0,1fr)_420px]">
          <DashboardTimeFrameFilter />
          <div className="grid min-w-0 grid-cols-1 items-center gap-3 px-1 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto_116px]">
            <HeroMetaItem icon={<Building2 className="h-4 w-4" />} label="Selected Organization" value={selectedOrganizationLabel} />
            <span className="hidden h-5 w-px bg-border/70 sm:block" />
            <HeroRefreshButton value={lastUpdatedLabel} refreshing={isRefreshing} onRefresh={onRefresh} />
          </div>
        </div>
      </div>
    </section>
  )
}

function AttentionRequiredCard({ card }: { card: AttentionCard }) {
  const Icon = card.icon

  return (
    <Link
      href={card.href}
      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:bg-accent/20"
    >
      <div className="mb-4 flex justify-end">
        <StatusBadge status={card.status} />
      </div>
      {card.status === "loading" ? (
        <BoxLoader className="min-h-[150px]" />
      ) : (
        <div className="flex items-start gap-4">
          <span className={cn("flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border shadow-xl", card.tone)}>
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">{card.title}</h3>
            <p className="mt-1 text-3xl font-semibold leading-none text-current">{card.value}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{card.description}</p>
            {card.details && card.details.length > 0 ? (
              <div className="mt-4 grid grid-cols-3 gap-x-4 gap-y-2">
                {card.details.map((detail) => (
                  <div key={detail.label} className="min-w-0">
                    <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{detail.label}</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">{detail.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      )}

      <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-primary">
        <span>View details</span>
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
      </div>
    </Link>
  )
}

type ChartRow = {
  label: string
  value: number
  color?: string
}

const chartColorClasses = ["bg-primary", "bg-primary/75", "bg-primary/55", "bg-primary/35", "bg-muted-foreground/40"]
const chartColorStops = ["#7c5cff", "#8b7cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"]

function chartTotal(rows: ChartRow[]) {
  return rows.reduce((sum, row) => sum + row.value, 0)
}

function BoxLoader({ className }: { className?: string }) {
  return (
    <div className={cn("flex min-h-40 flex-1 items-center justify-center", className)}>
      <Loader2 className="h-8 w-8 animate-spin text-primary" role="status" aria-label="Loading" />
    </div>
  )
}

function OperationalGroup({
  number,
  title,
  badge,
  children,
  className,
}: {
  number: string
  title: string
  badge: string
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "relative flex h-full min-h-[520px] flex-col overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-sm 2xl:p-4",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_0%,color-mix(in_oklch,var(--primary)_6%,transparent),transparent_30%)]" />
      <div className="mb-3 flex min-h-10 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-semibold text-primary">
            {number}
          </span>
          <h3 className="truncate text-base font-semibold text-foreground 2xl:text-lg">{title}</h3>
        </div>
        <span className="hidden max-w-[132px] shrink-0 truncate rounded-lg border border-primary/15 bg-primary/10 px-2.5 py-1 text-[11px] leading-tight text-primary sm:inline-block 2xl:max-w-[190px]">
          {badge}
        </span>
      </div>
      <div className="relative flex-1">{children}</div>
    </div>
  )
}

function ChartPanel({
  label,
  title,
  href,
  loading = false,
  children,
}: {
  label: string
  title: string
  href?: string
  loading?: boolean
  children: ReactNode
}) {
  const className =
    "group/chart flex h-full min-h-[215px] flex-col rounded-xl border border-border bg-background/35 p-3 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10 2xl:min-h-[235px] 2xl:p-4"
  const content = (
    <>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-[11px] font-medium text-muted-foreground 2xl:h-7 2xl:w-7 2xl:text-xs">{label}</span>
        <h4 className="truncate text-sm font-semibold text-foreground">{title}</h4>
        {href ? <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/chart:translate-x-0.5 group-hover/chart:text-primary" /> : null}
      </div>
      <div className="flex flex-1 flex-col justify-center">{loading ? <BoxLoader /> : children}</div>
    </>
  )

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <div className={className}>
      {content}
    </div>
  )
}

function SeverityOverviewChart({ rows }: { rows: ChartRow[] }) {
  const total = chartTotal(rows)

  if (total === 0) return <p className="text-sm text-muted-foreground">No severity data available</p>

  return (
    <div>
      <div className="flex h-20 overflow-hidden rounded-lg border border-border bg-muted/40">
        {rows.map((row, index) => {
          const width = row.value > 0 ? `${Math.max(6, (row.value / total) * 100)}%` : "0%"
          const percent = Math.round((row.value / total) * 100)
          return (
            <div
              key={row.label}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center overflow-hidden border-r border-white/10 p-2 text-center text-xs text-white last:border-r-0",
                row.color ?? chartColorClasses[index],
              )}
              style={{ width }}
            >
              <span className="text-base font-semibold">{percent}%</span>
              <span className="mt-0.5 text-[10px] opacity-90">{row.label}</span>
            </div>
          )
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {rows.map((row, index) => (
          <div key={row.label} className="flex items-center gap-2 text-xs">
            <span className={cn("h-2.5 w-2.5 rounded-full", row.color ?? chartColorClasses[index])} />
            <span className="text-muted-foreground">{row.label}</span>
            <span className="font-medium text-foreground">{formatNumber(row.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function IssueMixChart({ rows }: { rows: ChartRow[] }) {
  const total = chartTotal(rows)
  let current = 0
  const gradient =
    total > 0
      ? rows
          .map((row, index) => {
            const start = current
            const end = current + (row.value / total) * 100
            current = end
            const color = chartColorStops[index % chartColorStops.length]
            return `${color} ${start}% ${end}%`
          })
          .join(", ")
      : "var(--muted) 0% 100%"

  if (total === 0) return <p className="text-sm text-muted-foreground">No issue type data available</p>

  return (
    <div className="grid gap-4 sm:grid-cols-[130px_1fr]">
      <div
        className="relative mx-auto h-32 w-32 rounded-full"
        style={{ background: `conic-gradient(${gradient})` }}
      >
        <div className="absolute inset-3 rounded-full border border-white/10 bg-black/15" />
        <div className="absolute inset-8 flex flex-col items-center justify-center rounded-full bg-card text-center shadow-inner">
          <span className="text-xl font-semibold text-foreground">{formatNumber(total)}</span>
          <span className="text-[10px] text-muted-foreground">Total issues</span>
        </div>
      </div>
      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={row.label} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartColorStops[index % chartColorStops.length] }} />
            <span className="truncate text-muted-foreground">{row.label}</span>
            <span className="font-medium text-foreground">{formatNumber(row.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function HorizontalSignalChart({ rows, emptyLabel = "No data available" }: { rows: ChartRow[]; emptyLabel?: string }) {
  const max = Math.max(...rows.map((row) => row.value), 0)

  if (rows.length === 0 || max === 0) {
    return (
      <div className="flex min-h-44 flex-col items-center justify-center text-center">
        <div className="relative mb-3 flex h-20 w-20 items-center justify-center rounded-full border border-primary/20 bg-primary/5">
          <span className="absolute inset-3 rounded-full border border-primary/20" />
          <span className="absolute inset-6 rounded-full border border-primary/30" />
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
        </div>
        <p className="text-sm font-medium text-foreground">{emptyLabel}</p>
        <p className="mt-1 max-w-40 text-xs text-muted-foreground">Incidents will appear here when available.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {rows.map((row, index) => {
        const width = `${Math.max(8, (row.value / max) * 100)}%`
        return (
          <div key={row.label} className="grid grid-cols-[110px_1fr_44px] items-center gap-3 text-xs">
            <span className="truncate text-muted-foreground">{row.label}</span>
            <div className="h-2 overflow-hidden rounded-full bg-muted/70">
              <div
                className={cn("h-full rounded-full", row.color ?? chartColorClasses[index % chartColorClasses.length])}
                style={{ width }}
              />
            </div>
            <span className="text-right font-medium text-foreground">{formatNumber(row.value)}</span>
          </div>
        )
      })}
    </div>
  )
}

function TimelineAreaChart({
  points,
  labels,
  footer,
}: {
  points: number[]
  labels: string[]
  footer?: Array<{ label: string; value: string }>
}) {
  const values = points.length > 1 ? points : [0, 0, 0, 0, 0, 0]
  const max = Math.max(...values, 1)
  const step = 320 / Math.max(values.length - 1, 1)
  const linePath = values
    .map((value, index) => {
      const x = 10 + index * step
      const y = 120 - (value / max) * 86
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(" ")
  const areaPath = `${linePath} L${10 + (values.length - 1) * step} 132 L10 132 Z`

  return (
    <div>
      <svg viewBox="0 0 340 150" className="h-40 w-full" aria-hidden>
        <defs>
          <linearGradient id="timelineGradient" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        {[42, 72, 102, 132].map((y) => (
          <line key={y} x1="10" x2="330" y1={y} y2={y} stroke="var(--border)" strokeOpacity="0.65" />
        ))}
        <path d={areaPath} fill="url(#timelineGradient)" />
        <path d={linePath} fill="none" stroke="var(--primary)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        {values.map((value, index) => {
          const x = 10 + index * step
          const y = 120 - (value / max) * 86
          return <circle key={`${value}-${index}`} cx={x} cy={y} r="2.5" fill="var(--primary)" />
        })}
      </svg>
      <div className="mt-1 grid grid-cols-4 gap-2 text-[10px] text-muted-foreground">
        {labels.slice(0, 4).map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      {footer && footer.length > 0 ? (
        <div className="mt-3 grid grid-cols-4 gap-2 border-t border-border pt-3">
          {footer.map((item) => (
            <div key={item.label}>
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function LeakExposureChart({ rows }: { rows: ChartRow[] }) {
  const max = Math.max(...rows.map((row) => row.value), 0)
  const total = chartTotal(rows)

  if (max === 0) return <p className="text-sm text-muted-foreground">No leak data available</p>

  return (
    <div className="space-y-4">
      {rows.map((row, index) => {
        const width = `${Math.max(4, (row.value / max) * 100)}%`
        const percent = total > 0 ? Math.round((row.value / total) * 100) : 0
        return (
          <div key={row.label} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">{row.label}</span>
              <div className="text-right">
                <span className="text-sm font-semibold text-foreground">{formatNumber(row.value)}</span>
                <span className="ml-2 text-xs text-muted-foreground">{percent}%</span>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted/70">
              <div className={cn("h-full rounded-full", row.color ?? chartColorClasses[index])} style={{ width }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

type IntelMetric = {
  label: string
  value: number
  icon: LucideIcon
  href: string
}

function IntelMetricStack({ rows, loading = false }: { rows: IntelMetric[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {rows.map((row) => (
          <div key={row.label} className="rounded-xl border border-border bg-background/35 p-3">
            <BoxLoader className="min-h-16" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {rows.map((row) => {
        const Icon = row.icon
        return (
          <Link
            key={row.label}
            href={row.href}
            className="group/intel flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background/35 p-3 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/30">
              <Icon className="h-4 w-4 text-primary" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold leading-none text-foreground 2xl:text-2xl">{formatNumber(row.value)}</p>
              <p className="truncate text-xs text-muted-foreground">{row.label}</p>
            </div>
            <ArrowRight className="ml-auto hidden h-4 w-4 shrink-0 text-muted-foreground transition group-hover/intel:translate-x-0.5 group-hover/intel:text-primary 2xl:block" />
          </Link>
        )
      })}
    </div>
  )
}

function SectorExposureTable({ rows, href, loading = false }: { rows: ChartRow[]; href?: string; loading?: boolean }) {
  const max = Math.max(...rows.map((row) => row.value), 1)

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-background/35 p-4">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-foreground">Sector Exposure</h4>
        </div>
        <BoxLoader className="min-h-40" />
      </div>
    )
  }

  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No industry data available</p>

  const className = "group/sector rounded-xl border border-border bg-background/35 p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10"
  const content = (
    <>
      <div className="flex items-center gap-2">
        <h4 className="text-sm font-semibold text-foreground">Sector Exposure</h4>
        {href ? <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/sector:translate-x-0.5 group-hover/sector:text-primary" /> : null}
      </div>
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-[160px_1fr_70px] gap-4 text-[10px] uppercase tracking-wide text-muted-foreground">
          <span>Sector</span>
          <span />
          <span className="text-right">Exposure Count</span>
        </div>
        {rows.map((row) => {
          const width = `${Math.max(6, (row.value / max) * 100)}%`
          return (
            <div key={row.label} className="grid grid-cols-[160px_1fr_70px] items-center gap-4 text-xs">
              <span className="truncate text-muted-foreground">{row.label}</span>
              <div className="h-1.5 rounded-full bg-muted/70">
                <div className="h-full rounded-full bg-primary" style={{ width }} />
              </div>
              <span className="text-right font-medium text-foreground">{formatNumber(row.value)}</span>
            </div>
          )
        })}
      </div>
    </>
  )

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <div className={className}>
      {content}
    </div>
  )
}

function DashboardContent() {
  const {
    selectedOrganizations,
    dateFilterMode,
    customStartDate,
    customEndDate,
  } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const {
    selectedOrganizations: threatHubSelectedOrganizations,
    setSelectedOrganizations: setThreatHubSelectedOrganizations,
  } = useThreatHubUI()
  const dashboardTimeFrame = useMemo(
    () => resolveDashboardTimeFrame(dateFilterMode, customStartDate, customEndDate),
    [customEndDate, customStartDate, dateFilterMode],
  )

  useEffect(() => {
    if (JSON.stringify(threatHubSelectedOrganizations) !== JSON.stringify(selectedOrganizations)) {
      setThreatHubSelectedOrganizations(selectedOrganizations)
    }
  }, [selectedOrganizations, setThreatHubSelectedOrganizations, threatHubSelectedOrganizations])

  const cubexThreatHookOptions = useMemo(
    () =>
      selectedOrganizations.length === 0
        ? {
            enableUnscopedAllOrganizations: true,
            allOrganizationsQueryParams: {
              createdAtStart: dashboardTimeFrame.startDate,
              createdAtEnd: dashboardTimeFrame.endDate,
            },
          }
        : {
            enableUnscopedAllOrganizations: true,
          },
    [dashboardTimeFrame.endDate, dashboardTimeFrame.startDate, selectedOrganizations.length],
  )
  const {
    data: dashboardData,
    loading: dashboardLoading,
    error: dashboardError,
    refetch: refetchDashboard,
  } = useDashboardData()
  const {
    incidents,
    isLoading: incidentsLoading,
    error: incidentsError,
    refetch: refetchIncidents,
  } = useThreats(cubexThreatHookOptions)
  const leakCounts = useLeakCounts({
    startDate: dashboardTimeFrame.startDate,
    endDate: dashboardTimeFrame.endDate,
  })
  const { refetch: refetchLeakCounts } = leakCounts
  const breachRecordCounts = useLeakCounts()
  const { refetch: refetchBreachRecordCounts } = breachRecordCounts
  const [landscapeData, setLandscapeData] = useState<LandscapeData | null>(null)
  const [landscapeLoading, setLandscapeLoading] = useState(true)
  const [landscapeError, setLandscapeError] = useState<string | null>(null)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const loadLandscape = useCallback(async (options: { signal?: AbortSignal } = {}) => {
    setLandscapeLoading(true)
    setLandscapeError(null)
    try {
      const response = await fetchWithAuth("/api/threat/landscape", {
        cache: "no-store",
        signal: options.signal,
      })
      if (!response.ok) throw new Error("Failed to load threat landscape")
      const nextData = (await response.json()) as LandscapeData
      setLandscapeData(nextData)
    } catch (error) {
      if (options.signal?.aborted) return
      setLandscapeError(error instanceof Error ? error.message : "Failed to load threat landscape")
      setLandscapeData(null)
    } finally {
      if (!options.signal?.aborted) setLandscapeLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadLandscape({ signal: controller.signal })

    return () => {
      controller.abort()
    }
  }, [loadLandscape])

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    try {
      await Promise.allSettled([
        refetchDashboard(),
        refetchIncidents(),
        refetchLeakCounts(),
        refetchBreachRecordCounts(),
        loadLandscape(),
      ])
      setLastUpdatedAt(new Date())
    } finally {
      setIsRefreshing(false)
    }
  }, [loadLandscape, refetchBreachRecordCounts, refetchDashboard, refetchIncidents, refetchLeakCounts])

  useEffect(() => {
    if (!dashboardLoading && !incidentsLoading && !leakCounts.isLoading && !breachRecordCounts.isLoading && !landscapeLoading) {
      setLastUpdatedAt(new Date())
    }
  }, [breachRecordCounts.isLoading, dashboardLoading, incidentsLoading, leakCounts.isLoading, landscapeLoading])

  const selectedOrganizationLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length > 1) return `${selectedOrganizations.length} organizations`

    const selectedId = selectedOrganizations[0]
    const selectedOrganization = organizations.find(
      (organization) =>
        organization.numericId === selectedId ||
        String(organization.numericId) === String(selectedId) ||
        organization.id === String(selectedId),
    )

    return selectedOrganization?.name ?? `Org #${selectedId}`
  }, [organizations, selectedOrganizations])

  const lastUpdatedLabel = lastUpdatedAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(lastUpdatedAt)
    : "Syncing..."

  const assetCounts = dashboardData.assetCounts
  const totalAssets = assetCounts.total || assetCounts.totalFour
  const criticalIssues = dashboardData.severityCounts.critical
  const dashboardStatus = getStatus(dashboardLoading, dashboardError, totalAssets > 0 || dashboardData.totalIssues > 0)

  const cubexDashboardIncidents = useMemo(() => {
    return incidents.filter((incident) => {
      const added = new Date(incident.added).getTime()
      return Number.isFinite(added) && added >= dashboardTimeFrame.fromMs && added <= dashboardTimeFrame.toMs
    })
  }, [dashboardTimeFrame.fromMs, dashboardTimeFrame.toMs, incidents])

  const awaitingFeedbackIncidents = cubexDashboardIncidents.filter((incident) => incident.status.toLowerCase() === "awaiting feedback")
  const activeMonitoringIncidents = cubexDashboardIncidents.filter((incident) => {
    const status = incident.status.toLowerCase()
    return status.includes("active monitoring") || status === "monitoring" || status === "monitor"
  })
  const takedownCompletedIncidents = cubexDashboardIncidents.filter((incident) => incident.status.toLowerCase() === "takedown completed")
  const incidentTypeCounts = aggregateBy(cubexDashboardIncidents, (incident) => incident.type)
  const incidentStatusCounts = aggregateBy(cubexDashboardIncidents, (incident) => incident.status)
  const cubexStatus = getStatus(incidentsLoading, incidentsError, cubexDashboardIncidents.length > 0)
  const breachedCredentialsTotal = breachRecordCounts.data?.breachedCredentials ?? 0
  const leakTotal =
    (leakCounts.data?.breachedCredentials ?? 0) +
    (leakCounts.data?.cardLeaks ?? 0) +
    (leakCounts.data?.infostealer ?? 0)
  const leakStatus = getStatus(leakCounts.isLoading, leakCounts.error, leakTotal > 0)
  const infostealerTotal = leakCounts.data?.infostealer ?? 0

  const totalThreatClaims = landscapeData?.stats.totalClaims ?? 0
  const landscapeStatus = getStatus(landscapeLoading, landscapeError, totalThreatClaims > 0)
  const cubeSightChartPoints = dashboardData.keyMetrics.issueCountByDay.map((point) => point.count)
  const selectedTrendLabel = timeFrameTrendLabels[dateFilterMode]
  const cubeXTrend = useMemo(() => {
    const midpoint = dashboardTimeFrame.fromMs + (dashboardTimeFrame.toMs - dashboardTimeFrame.fromMs) / 2
    const current = cubexDashboardIncidents.filter((incident) => {
      const added = new Date(incident.added).getTime()
      return Number.isFinite(added) && added >= midpoint && added <= dashboardTimeFrame.toMs
    }).length
    const previous = cubexDashboardIncidents.filter((incident) => {
      const added = new Date(incident.added).getTime()
      return Number.isFinite(added) && added >= dashboardTimeFrame.fromMs && added < midpoint
    }).length

    return getTrend(current, previous, selectedTrendLabel)
  }, [cubexDashboardIncidents, dashboardTimeFrame.fromMs, dashboardTimeFrame.toMs, selectedTrendLabel])
  const cubeIntelChartPoints = landscapeData?.attacksOverTime.map((point) => point.count)

  const productCards: ProductCard[] = [
    {
      title: "CubeSight",
      subtitle: "Attack surface management",
      href: "/cubesight/dashboard",
      icon: Eye,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      chartColor: "var(--primary)",
      metricLabel: "Total Assets",
      metricValue: formatNumber(totalAssets),
      status: dashboardStatus,
      chartPoints: cubeSightChartPoints,
      trend: getTrendFromSeries(cubeSightChartPoints, selectedTrendLabel),
      supportingMetrics: [
        { label: "Domains", value: formatNumber(assetCounts.domains) },
        { label: "Hostnames", value: formatNumber(assetCounts.hosts) },
        { label: "IP Addresses", value: formatNumber(assetCounts.ips) },
        { label: "Ports & Services", value: formatNumber(assetCounts.portsServices) },
      ],
    },
    {
      title: "CubeX",
      subtitle: "Extended detection & response",
      href: "/cubex",
      icon: Shield,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      chartColor: "var(--primary)",
      metricLabel: "Total Incidents",
      metricValue: formatNumber(cubexDashboardIncidents.length),
      status: cubexStatus,
      chartPoints: Object.values(incidentStatusCounts),
      trend: cubeXTrend,
      supportingMetrics: [
        { label: "Total Incidents", value: formatNumber(cubexDashboardIncidents.length) },
        { label: "Awaiting Feedback", value: formatNumber(awaitingFeedbackIncidents.length) },
        { label: "Active Monitoring", value: formatNumber(activeMonitoringIncidents.length) },
        { label: "Takedown Completed", value: formatNumber(takedownCompletedIncidents.length) },
      ],
    },
    {
      title: "CubeIntel",
      subtitle: "Threat intelligence",
      href: "/cubeintel",
      icon: Database,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      chartColor: "var(--primary)",
      metricLabel: "Total Threat Claims",
      metricValue: formatNumber(totalThreatClaims),
      status: landscapeStatus,
      chartPoints: cubeIntelChartPoints,
      trend: getTrendFromSeries(cubeIntelChartPoints, "global trend"),
      supportingMetrics: [
        { label: "Industries", value: formatNumber(landscapeData?.topIndustries.length ?? 0) },
        { label: "Attack Types", value: formatNumber(landscapeData?.attackTypeDistribution.length ?? 0) },
        { label: "Countries", value: formatNumber(landscapeData?.topCountries.length ?? 0) },
        { label: "Latest Claims", value: formatNumber(landscapeData?.latestClaims.length ?? 0) },
      ],
    },
    {
      title: "CubeVISION",
      subtitle: "Security visibility and executive insights",
      icon: Sparkles,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      chartColor: "var(--primary)",
      metricLabel: "",
      metricValue: "",
      status: "empty",
      comingSoon: true,
      trend: { value: "", direction: "flat", label: "roadmap" },
      supportingMetrics: [],
    },
  ]

  const attentionCards: AttentionCard[] = [
    {
      title: "Critical Issues",
      description: "Immediate action required across your environment",
      href: "/cubesight/findings",
      icon: AlertTriangle,
      value: formatNumber(criticalIssues),
      status: getStatus(dashboardLoading, dashboardError, criticalIssues > 0),
      tone: "border-destructive/25 bg-destructive/10 text-destructive shadow-destructive/20",
    },
    {
      title: "Awaiting Feedback",
      description: "CubeX incidents waiting for feedback",
      href: "/cubex/threats-hub",
      icon: ShieldCheck,
      value: formatNumber(awaitingFeedbackIncidents.length),
      status: getStatus(incidentsLoading, incidentsError, awaitingFeedbackIncidents.length > 0),
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
    },
    {
      title: "New Leaks",
      description: "Infostealer exposure records",
      href: "/cubex/leaks",
      icon: Database,
      value: formatNumber(infostealerTotal),
      status: leakStatus,
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
    },
    {
      title: "Breach Records",
      description: "Breached credentials records found",
      href: "/cubex/leaks/breached-credentials",
      icon: Database,
      value: formatNumber(breachedCredentialsTotal),
      status: getStatus(breachRecordCounts.isLoading, breachRecordCounts.error, breachedCredentialsTotal > 0),
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
    },
  ]

  const severityChartRows: ChartRow[] = severityOrder.map((severity) => {
    const severityKey = severity === "Informational" ? "info" : severity.toLowerCase()
    return {
      label: severity,
      value: dashboardData.severityCounts[severityKey as keyof typeof dashboardData.severityCounts] ?? 0,
      color: severityColors[severity],
    }
  })
  const dominantSeverity = severityChartRows.reduce<ChartRow | null>((current, row) => {
    if (!current || row.value > current.value) return row
    return current
  }, null)
  const severityMajorityBadge =
    dominantSeverity && dominantSeverity.value > 0 ? `${dominantSeverity.label} severity majority` : "No severity data"
  const issueTypeChartRows = topEntries(dashboardData.issueTypeCounts).map((row, index) => ({
    ...row,
    color: chartColorClasses[index % chartColorClasses.length],
  }))
  const incidentDistributionRows = Object.entries(incidentTypeCounts)
    .map(([label, value]) => ({ label: formatIncidentTypeLabel(label), value: Number(value || 0) }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map((row, index) => ({
      ...row,
      color: chartColorClasses[index % chartColorClasses.length],
    }))
  const attackTypeRows = (landscapeData?.attackTypeDistribution ?? []).slice(0, 4).map((row, index) => ({
    label: row.category,
    value: row.count,
    color: chartColorClasses[index % chartColorClasses.length],
  }))
  const leakExposureRows: ChartRow[] = [
    { label: "Infostealer Logs", value: leakCounts.data?.infostealer ?? 0, color: "bg-primary" },
    { label: "Breached Credentials", value: leakCounts.data?.breachedCredentials ?? 0, color: "bg-sky-500" },
    { label: "Card Leaks", value: leakCounts.data?.cardLeaks ?? 0, color: "bg-teal-400" },
  ]
  const intelMetricRows: IntelMetric[] = [
    {
      label: "Threat Claims",
      value: totalThreatClaims,
      icon: Database,
      href: "/cubeintel/threat-landscape",
    },
    {
      label: "Ransomware",
      value: landscapeData?.stats.totalRansomware ?? 0,
      icon: AlertTriangle,
      href: "/cubeintel/threat-landscape",
    },
    {
      label: "DDoS Attacks",
      value: landscapeData?.stats.totalDDoS ?? 0,
      icon: Shield,
      href: "/cubeintel/threat-landscape",
    },
  ]
  const targetedIndustryRows = (landscapeData?.topIndustries ?? []).slice(0, 4).map((row, index) => ({
    label: row.name,
    value: row.count,
    color: chartColorClasses[index % chartColorClasses.length],
  }))

  return (
    <div className={cn(dashboardFont.className, "min-h-screen overflow-x-hidden bg-background text-foreground")}>
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_0%,color-mix(in_oklch,var(--primary)_16%,transparent),transparent_28%),radial-gradient(circle_at_86%_12%,color-mix(in_oklch,var(--primary)_10%,transparent),transparent_30%),linear-gradient(180deg,var(--background)_0%,var(--background)_100%)]" />
      <CommandCenterHeader />

      <main className="relative z-10 flex w-full flex-col gap-4 px-3 pb-4 pt-20 sm:px-4 lg:px-5">
        <HeroPanel
          selectedOrganizationLabel={selectedOrganizationLabel}
          lastUpdatedLabel={lastUpdatedLabel}
          isRefreshing={isRefreshing}
          onRefresh={handleRefresh}
        />

        <section className="grid grid-cols-[repeat(4,minmax(240px,1fr))] gap-3 overflow-x-auto pb-1">
          {productCards.map((card) => (
            <ProductMetricCard key={card.title} card={card} />
          ))}
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Attention Required</h2>
              <p className="mt-1 text-sm text-muted-foreground">Critical items across your security programs</p>
            </div>
            <Link href="/cubesight/findings" className="hidden items-center gap-2 text-sm text-primary transition hover:text-primary/80 sm:flex">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {attentionCards.map((card) => (
              <AttentionRequiredCard key={card.title} card={card} />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-2xl font-semibold text-foreground">Operational Charts</h2>
              <p className="mt-1 text-sm text-muted-foreground">Executive breakdown of security exposure and threat activity.</p>
            </div>
          </div>

          <div className="grid items-stretch gap-3 xl:grid-cols-[repeat(3,minmax(0,1fr))]">
            <OperationalGroup number="1" title="Exposure & Issue Health" badge={severityMajorityBadge}>
              <div className="grid h-full grid-rows-2 gap-3">
                <ChartPanel
                  label="A"
                  title="Issue Severity Breakdown"
                  href="/cubesight/findings"
                  loading={dashboardLoading}
                >
                  <SeverityOverviewChart rows={severityChartRows} />
                </ChartPanel>
                <ChartPanel
                  label="B"
                  title="Issue Type Breakdown"
                  href="/cubesight/findings"
                  loading={dashboardLoading}
                >
                  <IssueMixChart rows={issueTypeChartRows} />
                </ChartPanel>
              </div>
            </OperationalGroup>

            <OperationalGroup number="2" title="Incident & Leak Signals" badge="Live incidents and leak exposure">
              <div className="grid h-full grid-rows-2 gap-3">
                <ChartPanel
                  label="A"
                  title="Incident Distribution"
                  href="/cubex/threats-hub"
                  loading={incidentsLoading}
                >
                  <HorizontalSignalChart rows={incidentDistributionRows} emptyLabel="No incident distribution available" />
                </ChartPanel>
                <ChartPanel
                  label="B"
                  title="Leak Breakdown"
                  href="/cubex/leaks"
                  loading={leakCounts.isLoading}
                >
                  <LeakExposureChart rows={leakExposureRows} />
                </ChartPanel>
              </div>
            </OperationalGroup>

            <OperationalGroup number="3" title="Attack & Sector Exposure" badge="Threat patterns and sector exposure">
              <div className="space-y-3">
                <IntelMetricStack rows={intelMetricRows} loading={landscapeLoading} />
                <div className="grid gap-3">
                  <Link
                    href="/cubeintel/threat-landscape"
                    className="group/leak-chart rounded-xl border border-border bg-background/35 p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10"
                  >
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-foreground">Attack Type Distribution</h4>
                      <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/leak-chart:translate-x-0.5 group-hover/leak-chart:text-primary" />
                    </div>
                    <div className="mt-4">
                      {landscapeLoading ? <BoxLoader className="min-h-40" /> : <HorizontalSignalChart rows={attackTypeRows} emptyLabel="No attack data available" />}
                    </div>
                  </Link>
                  <SectorExposureTable rows={targetedIndustryRows} href="/cubeintel/threat-landscape" loading={landscapeLoading} />
                </div>
              </div>
            </OperationalGroup>
          </div>
        </section>

        </main>
    </div>
  )
}

function Providers({ children }: { children: ReactNode }) {
  return <ThreatHubUIProvider>{children}</ThreatHubUIProvider>
}

export default function HomePage() {
  return (
    <Providers>
      <DashboardContent />
    </Providers>
  )
}