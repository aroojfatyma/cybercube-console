"use client"

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { Plus_Jakarta_Sans } from "next/font/google"
import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronDown,
  Check,
  Database,
  Eye,
  Loader2,
  Lock,
  Minus,
  Shield,
  ShieldCheck,
  Sparkles,
  Settings,
} from "lucide-react"
import type { LandscapeData } from "@/app/cubeintel/components/threat-landscape/types"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"
import { OrganizationSwitchDialog, toOrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { OrganizationScopeAvatars } from "@/components/organization/organization-scope-avatars"
import { ProfileMenu } from "@/components/profile-menu"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useLeakCounts } from "@/hooks/use-leak-counts"
import { useOrganizations } from "@/hooks/use-organizations"
import { useOrganizationSwitchWithBilling } from "@/hooks/use-organization-switch-with-billing"
import { useAuth } from "@/contexts/auth-context"
import { resolveOrganizationScopeDisplay } from "@/lib/organization-scope-display"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { ThreatHubUIProvider, useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { useThreats } from "@/hooks/use-threats"
import { hasPlatformAccess, useSubscriptionModuleAccess, type PlatformKey } from "@/hooks/use-subscription-module-access"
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
  platform: PlatformKey
  icon: LucideIcon
  iconTone: string
  metricLabel: string
  metricValue: string
  status: Status
  comingSoon?: boolean
  locked?: boolean
  accessLoading?: boolean
  supportingMetrics: Array<{
    label: string
    value: string
  }>
}

type AttentionCard = {
  title: string
  description: string
  href: string
  platform: PlatformKey
  icon: LucideIcon
  value: string
  details?: Array<{
    label: string
    value: string
  }>
  tone: string
  status: Status
  locked?: boolean
  accessLoading?: boolean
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

const severityOrder = ["Critical", "High", "Medium", "Low", "Informational"] as const
type SeverityLabel = (typeof severityOrder)[number]

const severityColors: Record<(typeof severityOrder)[number], string> = {
  Critical: "bg-red-500",
  High: "bg-orange-500",
  Medium: "bg-violet-500",
  Low: "bg-blue-500",
  Informational: "bg-slate-500",
}

const severityHealthTones: Record<
  SeverityLabel,
  {
    card: string
    icon: string
    bar: string
    trendDown: string
    trendUp: string
  }
> = {
  Critical: {
    card: "border-red-500/35 bg-red-500/10 shadow-[inset_0_0_28px_rgba(239,68,68,0.08)]",
    icon: "bg-red-500 text-white",
    bar: "bg-red-500/70",
    trendDown: "text-red-400",
    trendUp: "text-red-400",
  },
  High: {
    card: "border-orange-500/35 bg-orange-500/10 shadow-[inset_0_0_28px_rgba(249,115,22,0.08)]",
    icon: "text-orange-400",
    bar: "bg-orange-500/70",
    trendDown: "text-red-400",
    trendUp: "text-orange-400",
  },
  Medium: {
    card: "border-violet-500/45 bg-violet-500/15 shadow-[inset_0_0_32px_rgba(139,92,246,0.12)]",
    icon: "bg-violet-500",
    bar: "bg-violet-500/80",
    trendDown: "text-violet-400",
    trendUp: "text-emerald-400",
  },
  Low: {
    card: "border-blue-500/35 bg-blue-500/10 shadow-[inset_0_0_28px_rgba(59,130,246,0.08)]",
    icon: "border-2 border-blue-500",
    bar: "bg-blue-500/65",
    trendDown: "text-blue-400",
    trendUp: "text-blue-400",
  },
  Informational: {
    card: "border-slate-500/35 bg-slate-500/10 shadow-[inset_0_0_28px_rgba(148,163,184,0.06)]",
    icon: "border border-slate-400 text-slate-300",
    bar: "bg-slate-600/70",
    trendDown: "text-slate-400",
    trendUp: "text-slate-300",
  },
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
  return (
    <Link href="/" className="flex min-w-0 items-center gap-5">
      <Image
        src="/cybercube-logo-console.svg"
        alt="CyberCube"
        width={199}
        height={84}
        className="h-12 w-auto transition-all"
        priority
      />
      <span className="h-9 w-px shrink-0 bg-white/20" aria-hidden />
      <Image
        src="/saudi-tech-ar-01.svg"
        alt="Saudi Tech"
        width={156}
        height={80}
        className="h-12 w-auto transition-all"
        priority
      />
    </Link>
  )
}

const heroGlassControlClassName =
  "border border-white/10 bg-white/[0.06] shadow-[0_16px_40px_-26px_rgba(124,92,255,0.85)] backdrop-blur-xl hover:border-white/20 hover:bg-white/[0.11]"

function HeroOrganizationSelector() {
  const { organizations, refetchOrganizations } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useCubeSightUI()
  const { profile } = useCurrentUserProfile()
  const { user } = useAuth()
  const isInternalUser = isInternalStaffUserType(profile?.userType)
  const [orgDialogOpen, setOrgDialogOpen] = useState(false)

  const organizationOptions = useMemo(
    () =>
      organizations
        .map((org) => toOrganizationSwitchItem(org))
        .filter((org): org is NonNullable<ReturnType<typeof toOrganizationSwitchItem>> => org != null),
    [organizations],
  )

  const organizationScopeDisplay = useMemo(
    () => resolveOrganizationScopeDisplay(organizationOptions, selectedOrganizations),
    [organizationOptions, selectedOrganizations],
  )

  const displayName = useMemo(() => {
    if (!user) return "User"
    const firstName = user.first_name
    const lastName = user.last_name
    if (firstName && lastName) return `${firstName} ${lastName}`
    if (firstName) return firstName
    if (lastName) return lastName
    if (user.username) return user.username
    if (user.email) return user.email.split("@")[0] || user.email
    return "User"
  }, [user])

  const getOrganizationName = useCallback(
    (id: number) => organizationOptions.find((org) => org.id === id)?.name ?? null,
    [organizationOptions],
  )

  const {
    onChange: onOrganizationChange,
    billingSubscriptionDialog,
    openBillingSubscriptionForOrg,
  } = useOrganizationSwitchWithBilling(setSelectedOrganizations, {
    isInternalUser,
    selectedIds: selectedOrganizations,
    getOrganizationName,
    setOrgDialogOpen,
  })

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn(
          "h-[58px] w-[min(100%,320px)] sm:w-[320px] justify-start gap-3 rounded-2xl px-3 text-left",
          heroGlassControlClassName,
        )}
        onClick={() => setOrgDialogOpen(true)}
      >
        <OrganizationScopeAvatars
          organizations={organizationScopeDisplay.visibleOrganizations}
          overflowCount={organizationScopeDisplay.overflowCount}
          size="sm"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{displayName}</span>
          <span className="mt-0.5 block truncate text-xs text-white/55">
            {organizationScopeDisplay.subtitle}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-white/55" />
      </Button>
      <OrganizationSwitchDialog
        open={orgDialogOpen}
        onOpenChange={setOrgDialogOpen}
        organizations={organizationOptions}
        selectedIds={selectedOrganizations}
        onChange={onOrganizationChange}
        onRefetch={refetchOrganizations}
        isInternalUser={isInternalUser}
        onOpenBillingSubscription={openBillingSubscriptionForOrg}
      />
      {billingSubscriptionDialog}
    </>
  )
}

function ProductMetricCardBodySkeleton({ includeButton = true }: { includeButton?: boolean }) {
  return (
    <>
      <div className="mt-6" aria-hidden>
        <Skeleton className="h-3 w-36 rounded-md" />
        <Skeleton className="mt-3 h-10 w-32 rounded-lg 2xl:h-12" />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5" aria-hidden>
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="landing-product-stat flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/35 px-3 py-2.5"
          >
            <Skeleton className="h-3 w-[4.5rem] rounded-full" />
            <Skeleton className="h-5 w-10 rounded-md" />
          </div>
        ))}
      </div>

      {includeButton ? (
        <span className="mt-auto pt-5" aria-hidden>
          <span className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary/70 px-4 py-3 text-sm font-semibold text-primary-foreground">
            Open Product
            <ArrowRight className="h-4 w-4 opacity-70" />
          </span>
        </span>
      ) : null}
    </>
  )
}

function CheckingStatusBadge({
  checking,
  className,
}: {
  checking: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary",
        className,
      )}
    >
      {checking ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lock className="h-3 w-3" />}
      {checking ? "Checking" : "Locked"}
    </span>
  )
}

function ProductMetricCard({ card }: { card: ProductCard }) {
  const Icon = card.icon
  const isLocked = Boolean(card.locked || card.comingSoon)
  const isDataLoading = !isLocked && card.status === "loading"
  const isChecking = Boolean(card.accessLoading || isDataLoading)
  const showBodySkeleton = isChecking
  const cardClassName = cn(
    "landing-product-card group/product relative flex min-h-[292px] overflow-hidden rounded-[1.75rem] border border-white/10 bg-card/85 p-5 text-card-foreground shadow-[0_24px_80px_-56px_rgba(124,92,255,0.75)] backdrop-blur-xl transition duration-300 2xl:p-6",
    isLocked
      ? "cursor-not-allowed opacity-90"
      : "hover:border-primary/35 hover:bg-card/95 hover:shadow-[0_28px_90px_-52px_rgba(124,92,255,0.95)]",
  )

  const content = (
    <>
      <div className="landing-product-glow pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_0%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
      <div className="relative flex h-full min-h-0 w-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-[0_16px_32px_-24px_hsl(var(--primary))]", card.iconTone)}>
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">{card.title}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{card.subtitle}</p>
            </div>
          </div>
          {isChecking || isLocked ? (
            <CheckingStatusBadge checking={isChecking} />
          ) : null}
        </div>

        {showBodySkeleton ? (
          <div
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              isLocked && !card.accessLoading && "pointer-events-none opacity-55 blur-[2px]",
            )}
            aria-busy="true"
            aria-label="Loading product metrics"
          >
            <ProductMetricCardBodySkeleton includeButton={!isLocked || Boolean(card.accessLoading)} />
          </div>
        ) : isLocked ? (
          <>
            <div className="mt-6 flex-1 pointer-events-none opacity-55 blur-[2px]" aria-hidden>
              <ProductMetricCardBodySkeleton includeButton={false} />
            </div>
            <span
              className="group/locked-button relative mt-5 flex w-full cursor-not-allowed items-center justify-center rounded-2xl border border-primary/15 bg-primary/20 px-4 py-3 text-primary/70"
              title="Not included in your assigned access"
            >
              <Lock className="h-4 w-4" />
              <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-primary/20 bg-popover px-2.5 py-1 text-[11px] font-medium text-popover-foreground opacity-0 shadow-lg transition group-hover/locked-button:opacity-100">
                Not included in your assigned access
              </span>
            </span>
          </>
        ) : (
          <>
            <div className="mt-6">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{card.metricLabel}</p>
              <p className="mt-3 truncate text-4xl font-semibold leading-none text-foreground 2xl:text-5xl">{card.metricValue}</p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              {card.supportingMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="landing-product-stat flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/35 px-3 py-2.5 transition group-hover/product:border-primary/20 group-hover/product:bg-accent/10"
                >
                  <p className="min-w-0 truncate text-xs text-muted-foreground">{metric.label}</p>
                  <p className="shrink-0 text-base font-semibold text-primary">{metric.value}</p>
                </div>
              ))}
            </div>

            <span className="mt-auto pt-5">
              <span className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-[0_18px_40px_-24px_hsl(var(--primary))] transition duration-300 group-hover/product:-translate-y-0.5 group-hover/product:bg-primary/90 group-hover/product:shadow-[0_22px_48px_-24px_hsl(var(--primary))] group-active/product:translate-y-0">
                Open Product
                <ArrowRight className="h-4 w-4 transition group-hover/product:translate-x-1" />
              </span>
            </span>
          </>
        )}

      </div>
    </>
  )

  if (isLocked || !card.href) {
    return (
      <div className={cardClassName} aria-disabled="true" aria-busy={showBodySkeleton}>
        {content}
      </div>
    )
  }

  return (
    <Link
      href={card.href}
      className={cn(cardClassName, isDataLoading && "pointer-events-none")}
      aria-busy={isDataLoading}
    >
      {content}
    </Link>
  )
}

function MoreProductsButton({
  expanded,
  onToggle,
}: {
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className={cn(
        "landing-more-products-button group/more flex min-w-[170px] items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-card/80 px-3 py-2.5 text-left text-foreground shadow-[0_18px_54px_-42px_rgba(124,92,255,0.8)] backdrop-blur-xl transition",
        "hover:-translate-y-0.5 hover:border-primary/35 hover:bg-card/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <span>
          <span className="block text-xs font-semibold">{expanded ? "Hide products" : "More products"}</span>
        </span>
      </span>
      <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition", expanded && "rotate-180")} />
    </button>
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
    <div className="w-[min(100%,220px)] sm:w-[220px]">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={cn(
              "h-[58px] w-full justify-start gap-3 rounded-2xl px-3 text-left",
              heroGlassControlClassName,
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 text-primary">
              <Calendar className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45">
                Time Range
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-white">{selectedLabel}</span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-white/55" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {timeFrameOptions.map((option) => {
            const selected = dateFilterMode === option.value

            return (
              <DropdownMenuItem
                key={option.value}
                className="flex cursor-pointer items-center justify-between"
                onSelect={() => setDateFilterMode(option.value)}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 text-primary" /> : null}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {dateFilterMode === "custom" ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] p-2 backdrop-blur-xl">
          <Input
            type="date"
            value={customStartDate}
            max={customEndDate || undefined}
            onChange={(event) => setCustomStartDate(event.target.value)}
            aria-label="Dashboard start date"
            className="h-9 w-[150px] border-white/10 bg-black/10 text-sm text-white"
          />
          <span className="text-xs text-white/45">to</span>
          <Input
            type="date"
            value={customEndDate}
            min={customStartDate || undefined}
            onChange={(event) => setCustomEndDate(event.target.value)}
            aria-label="Dashboard end date"
            className="h-9 w-[150px] border-white/10 bg-black/10 text-sm text-white"
          />
        </div>
      ) : null}
    </div>
  )
}

function HeroPanel() {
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
    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-card px-5 py-6 shadow-[0_30px_100px_-70px_rgba(124,92,255,0.95)] sm:px-7 lg:px-8">
      <Image
        src="/kg.png"
        alt=""
        fill
        className="object-cover object-[72%_18%] opacity-90"
        sizes="100vw"
        priority
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(4,6,24,0.98)_0%,rgba(4,6,24,0.92)_38%,rgba(4,6,24,0.58)_72%,rgba(4,6,24,0.2)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_35%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_34%)]" />
      <div className="landing-hero-bottom-fade absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />

      <div className="relative">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="px-1 py-1">
            <BrandMark />
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-11 w-11 rounded-2xl text-muted-foreground hover:text-foreground", heroGlassControlClassName)}
              asChild
            >
              <Link href="/global-settings" aria-label="Settings">
                <Settings className="h-4 w-4" />
              </Link>
            </Button>
            <NotificationInboxPopover
              triggerClassName={cn("h-11 w-11 rounded-2xl text-muted-foreground hover:text-foreground", heroGlassControlClassName)}
            />
            <ProfileMenu
              triggerVariant="full"
              hideGlobalSettings
              triggerClassName={cn(
                "h-11 rounded-2xl border-white/10 bg-white/[0.06] shadow-[0_16px_40px_-26px_rgba(124,92,255,0.85)] backdrop-blur-xl hover:border-white/20 hover:bg-white/[0.11]",
                "[&_p]:text-white/90 [&_p:last-child]:text-white/55",
              )}
            />
          </div>
        </div>

        <div className="mt-15 max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl" suppressHydrationWarning>
            Cybersecurity Operations Hub
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
            Turning noise into tailored AI-driven intelligence — to predict, detect, and eliminate digital threats that impact your brand.
          </p>
          <p className="mt-4 text-xs text-white/50">Here's your security overview for {today}.</p>
        </div>

        <div className="mt-7 flex flex-wrap items-start gap-3">
          <DashboardTimeFrameFilter />
          <HeroOrganizationSelector />
        </div>
      </div>
    </section>
  )
}

function AttentionRequiredCard({ card }: { card: AttentionCard }) {
  const Icon = card.icon
  const isLocked = Boolean(card.locked)
  const isLoading = card.status === "loading" && !isLocked
  const isChecking = Boolean(card.accessLoading || isLoading)
  const showPlaceholder = isLocked || isLoading

  const iconClassName = cn(
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border shadow-xl",
    card.tone,
  )

  const cardBody = (
    <div className="flex min-h-[76px] flex-1 items-start gap-3">
      <span className={iconClassName}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-sm font-semibold text-foreground">{card.title}</h3>
        <div className="mt-1 flex h-8 items-center">
          {showPlaceholder ? (
            <Skeleton className="h-8 w-20 rounded-lg" />
          ) : (
            <p className="text-3xl font-semibold leading-none text-current">{card.value}</p>
          )}
        </div>
        <div className="mt-2 min-h-10">
          {showPlaceholder ? (
            <Skeleton className="h-3 w-full max-w-[180px] rounded-full" />
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">{card.description}</p>
          )}
        </div>
        {isLoading ? (
          <div className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2" aria-hidden>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="min-w-0 space-y-1">
                <Skeleton className="h-2.5 w-12 rounded-full" />
                <Skeleton className="h-4 w-8 rounded-md" />
              </div>
            ))}
          </div>
        ) : !showPlaceholder && card.details && card.details.length > 0 ? (
          <div className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2">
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
  )

  const cardFooter = (
    <div className="mt-4 flex shrink-0 items-center justify-between border-t border-border pt-3 text-xs text-primary">
      {showPlaceholder ? (
        <>
          <Skeleton className="h-3 w-16 rounded-full" />
          <Skeleton className="h-4 w-4 rounded-full" />
        </>
      ) : (
        <>
          <span>View details</span>
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </>
      )}
    </div>
  )

  const content = (
    <>
      {isChecking || isLocked ? (
        <CheckingStatusBadge
          checking={isChecking}
          className="absolute right-3 top-3 z-20 px-2 py-0.5 font-medium"
        />
      ) : null}
      <div
        className={cn(
          "flex flex-1 flex-col",
          isLocked && !card.accessLoading && "pointer-events-none opacity-60 blur-[3px]",
        )}
      >
        {cardBody}
        {cardFooter}
      </div>
      {isLocked && !card.accessLoading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-background/35 backdrop-blur-[3px]">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-[0_18px_40px_-28px_hsl(var(--primary))]">
            <Lock className="h-5 w-5" />
          </span>
        </div>
      ) : null}
    </>
  )

  const className = cn(
    "group relative flex h-full min-h-[148px] flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm transition duration-300 hover:border-primary/30 hover:bg-accent/20",
  )

  if (isLocked) {
    return (
      <div className={cn(className, "cursor-not-allowed")} aria-disabled="true" aria-busy={isChecking}>
        {content}
      </div>
    )
  }

  return (
    <Link href={card.href} className={cn(className, isLoading && "pointer-events-none")} aria-busy={isLoading}>
      {content}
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

function HorizontalBarsSkeleton({ rows = 4 }: { rows?: number }) {
  const widths = ["w-[88%]", "w-[72%]", "w-[58%]", "w-[44%]", "w-[36%]"]

  return (
    <div className="flex flex-1 flex-col justify-center gap-2.5 py-1" aria-hidden>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="grid grid-cols-[110px_1fr_44px] items-center gap-2">
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className={cn("h-2 rounded-full", widths[index % widths.length])} />
          <Skeleton className="ml-auto h-3 w-8 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function SeverityOverviewSkeleton() {
  return (
    <div className="space-y-2" aria-hidden>
      <Skeleton className="h-3 w-32 rounded-full" />
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-20 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-3 w-36 rounded-full" />
      <Skeleton className="h-4 w-full rounded-md" />
      <div className="flex items-center justify-between border-t border-border pt-1.5">
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="h-4 w-10 rounded-md" />
      </div>
    </div>
  )
}

function DonutChartSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <div className="grid items-center gap-3 sm:grid-cols-[104px_1fr]">
        <Skeleton className="mx-auto h-24 w-24 rounded-full" />
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2">
              <Skeleton className="h-2.5 w-2.5 rounded-full" />
              <Skeleton className="h-3 w-full rounded-full" />
              <Skeleton className="h-3 w-8 rounded-full" />
              <Skeleton className="h-3 w-8 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-border/50 pt-1.5">
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="h-3 w-10 rounded-full" />
        <Skeleton className="h-3 w-10 rounded-full" />
      </div>
    </div>
  )
}

function LeakExposureSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-28 rounded-full" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-10 rounded-md" />
              <Skeleton className="h-3 w-8 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  )
}

function IntelMetricSkeleton() {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background/35 p-3" aria-hidden>
      <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <Skeleton className="h-6 w-12 rounded-md" />
        <Skeleton className="h-3 w-20 rounded-full" />
      </div>
      <Skeleton className="ml-auto hidden h-4 w-4 rounded-full 2xl:block" />
    </div>
  )
}

function SectorExposureSkeleton() {
  return (
    <div className="mt-3 space-y-2.5" aria-hidden>
      <div className="grid grid-cols-[160px_1fr_70px] gap-3">
        <Skeleton className="h-3 w-12 rounded-full" />
        <span />
        <Skeleton className="ml-auto h-3 w-16 rounded-full" />
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="grid grid-cols-[160px_1fr_70px] items-center gap-3">
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="ml-auto h-3 w-8 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function OperationalGroup({
  number,
  title,
  badge,
  children,
  className,
  locked = false,
  accessLoading = false,
}: {
  number: string
  title: string
  badge: string
  children: ReactNode
  className?: string
  locked?: boolean
  accessLoading?: boolean
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-2.5 shadow-sm 2xl:p-3",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_0%,color-mix(in_oklch,var(--primary)_6%,transparent),transparent_30%)]" />
      <div className="mb-2 flex min-h-9 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-semibold text-primary">
            {number}
          </span>
          <h3 className="truncate text-base font-semibold text-foreground 2xl:text-lg">{title}</h3>
        </div>
        {locked ? (
          <span className="hidden max-w-[132px] shrink-0 items-center gap-1.5 truncate rounded-lg border border-primary/15 bg-primary/10 px-2.5 py-1 text-[11px] leading-tight text-primary sm:inline-flex 2xl:max-w-[190px]">
            {accessLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lock className="h-3 w-3" />}
            {accessLoading ? "Checking" : "Locked"}
          </span>
        ) : (
          <span className="hidden max-w-[132px] shrink-0 truncate rounded-lg border border-primary/15 bg-primary/10 px-2.5 py-1 text-[11px] leading-tight text-primary sm:inline-block 2xl:max-w-[190px]">
            {badge}
          </span>
        )}
      </div>
      <div className={cn("relative flex flex-1 flex-col", locked && "locked-chart-preview pointer-events-none opacity-70 blur-[3px]")}>
        {children}
      </div>
      {locked ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-background/35 backdrop-blur-[3px]">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-[0_18px_40px_-28px_hsl(var(--primary))]">
            {accessLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />}
          </span>
        </div>
      ) : null}
    </div>
  )
}

function ChartPanel({
  label,
  title,
  href,
  loading = false,
  contentClassName,
  skeleton,
  children,
}: {
  label: string
  title: string
  href?: string
  loading?: boolean
  contentClassName?: string
  skeleton?: ReactNode
  children: ReactNode
}) {
  const className =
    "group/chart flex h-full min-h-[154px] flex-col rounded-xl border border-border bg-background/35 px-2.5 py-2 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10 2xl:px-3 2xl:py-2.5"
  const content = (
    <>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-[11px] font-medium text-muted-foreground 2xl:h-7 2xl:w-7 2xl:text-xs">{label}</span>
        <h4 className="truncate text-sm font-semibold text-foreground">{title}</h4>
        {href ? <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/chart:translate-x-0.5 group-hover/chart:text-primary" /> : null}
      </div>
      <div className={cn("flex flex-1 flex-col justify-start", contentClassName)} aria-busy={loading}>
        {loading ? skeleton ?? <HorizontalBarsSkeleton /> : children}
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

function SeverityStatusIcon({ severity, className }: { severity: SeverityLabel; className: string }) {
  if (severity === "Critical") {
    return <span className={cn("flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold", className)}>!</span>
  }

  if (severity === "High") {
    return <AlertTriangle className={cn("h-4 w-4", className)} />
  }

  if (severity === "Medium") {
    return <span className={cn("h-4 w-4 rounded-full", className)} />
  }

  if (severity === "Low") {
    return <span className={cn("h-4 w-4 rounded-full", className)} />
  }

  return <span className={cn("flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold", className)}>i</span>
}

function SeverityOverviewChart({ rows }: { rows: ChartRow[] }) {
  const total = chartTotal(rows)
  const normalizedRows = rows.map((row) => {
    const severity = (severityOrder.find((item) => item === row.label) ?? "Informational") as SeverityLabel
    return {
      ...row,
      severity,
      percent: total > 0 ? Math.round((row.value / total) * 100) : 0,
      tone: severityHealthTones[severity],
    }
  })
  const zeroRows = total > 0 ? normalizedRows.filter((row) => row.value === 0).length : 0
  const zeroSegmentWidth = zeroRows > 0 ? Math.min(12.5, 60 / zeroRows) : 0
  const reservedZeroWidth = zeroRows * zeroSegmentWidth
  const nonZeroTotal = normalizedRows.reduce((sum, row) => sum + (row.value > 0 ? row.value : 0), 0)
  const nonZeroWidth = Math.max(100 - reservedZeroWidth, 0)

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">At-a-glance summary</p>
      <div className="grid grid-cols-5 gap-1.5">
        {normalizedRows.map((row) => {
          const TrendIcon = row.value > 0 ? ArrowUpRight : row.severity === "Informational" ? Minus : ArrowDownRight
          const trendClassName = row.value > 0 ? row.tone.trendUp : row.tone.trendDown

          return (
            <div key={row.label} className={cn("min-w-0 rounded-lg border p-1.5", row.tone.card)}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <SeverityStatusIcon severity={row.severity} className={row.tone.icon} />
                <span className={cn("flex h-4 w-4 items-center justify-center", trendClassName)}>
                  <TrendIcon className="h-3 w-3" />
                </span>
              </div>
              <div className="text-lg font-semibold leading-none text-foreground">{formatNumber(row.value)}</div>
              <div className="mt-1 flex items-end justify-between gap-2">
                <span className="text-[10px] leading-none text-muted-foreground">{row.percent}%</span>
              </div>
              <div className="mt-1.5 truncate text-[10px] leading-none text-muted-foreground">{row.label}</div>
            </div>
          )
        })}
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Severity distribution</p>
        <div className="flex h-4 overflow-hidden rounded-md border border-border bg-muted/30">
          {normalizedRows.map((row) => {
            const width =
              total === 0
                ? `${100 / normalizedRows.length}%`
                : row.value === 0
                  ? `${zeroSegmentWidth}%`
                  : `${(row.value / Math.max(nonZeroTotal, 1)) * nonZeroWidth}%`

            return (
              <div
                key={row.label}
                className={cn(
                  "flex min-w-0 items-center justify-center border-r border-white/10 text-[10px] font-medium text-white/90 last:border-r-0",
                  row.tone.bar,
                )}
                style={{ width }}
              >
                {row.percent}%
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-1.5 text-xs">
        <span className="text-muted-foreground">Total Issues</span>
        <span className="font-medium text-foreground">{formatNumber(total)}</span>
      </div>
    </div>
  )
}

function IssueMixChart({ rows }: { rows: ChartRow[] }) {
  const total = chartTotal(rows)
  const normalizedRows = rows.map((row) => ({
    ...row,
    percent: total > 0 ? Math.round((row.value / total) * 100) : 0,
  }))
  let current = 0
  const gradient =
    total > 0
      ? normalizedRows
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
    <div className="flex flex-col gap-2">
      <div className="grid items-center gap-3 sm:grid-cols-[104px_1fr]">
        <div
          className="relative mx-auto h-24 w-24 rounded-full shadow-[0_0_24px_rgba(124,92,255,0.2)]"
          style={{ background: `conic-gradient(${gradient})` }}
        >
          <div className="absolute inset-3 rounded-full border border-white/10 bg-black/15" />
          <div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-card text-center shadow-inner">
            <span className="text-lg font-semibold leading-none text-foreground">{formatNumber(total)}</span>
            <span className="mt-0.5 text-[9px] leading-none text-muted-foreground">Total Issues</span>
          </div>
        </div>
        <div className="space-y-1.5">
          {normalizedRows.map((row, index) => (
            <div key={row.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 text-xs">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartColorStops[index % chartColorStops.length] }} />
              <span className="truncate text-muted-foreground">{row.label}</span>
              <span className="min-w-8 text-right font-medium tabular-nums text-foreground">{formatNumber(row.value)}</span>
              <span className="min-w-9 text-right tabular-nums text-muted-foreground">{row.percent}%</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-border/50 pt-1.5 text-xs">
        <span className="text-muted-foreground">Total Issues</span>
        <span className="font-medium tabular-nums text-foreground">{formatNumber(total)}</span>
        <span className="tabular-nums text-muted-foreground">100%</span>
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
    <div className="space-y-2">
      {rows.map((row, index) => {
        const width = `${Math.max(8, (row.value / max) * 100)}%`
        return (
          <div key={row.label} className="grid grid-cols-[110px_1fr_44px] items-center gap-2 text-xs">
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
    <div className="space-y-3">
      {rows.map((row, index) => {
        const width = `${Math.max(4, (row.value / max) * 100)}%`
        const percent = total > 0 ? Math.round((row.value / total) * 100) : 0
        return (
          <div key={row.label} className="space-y-1.5">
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
      <div className="grid grid-cols-3 gap-2" aria-busy="true">
        {rows.map((row) => (
          <IntelMetricSkeleton key={row.label} />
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
      <div className="h-full rounded-xl border border-border bg-background/35 p-3" aria-busy="true">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-foreground">Sector Exposure</h4>
        </div>
        <SectorExposureSkeleton />
      </div>
    )
  }

  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No industry data available</p>

  const className = "group/sector h-full rounded-xl border border-border bg-background/35 p-3 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10"
  const content = (
    <>
      <div className="flex items-center gap-2">
        <h4 className="text-sm font-semibold text-foreground">Sector Exposure</h4>
        {href ? <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/sector:translate-x-0.5 group-hover/sector:text-primary" /> : null}
      </div>
      <div className="mt-3 space-y-2.5">
        <div className="grid grid-cols-[160px_1fr_70px] gap-3 text-[10px] uppercase tracking-wide text-muted-foreground">
          <span>Sector</span>
          <span />
          <span className="text-right">Exposure Count</span>
        </div>
        {rows.map((row) => {
          const width = `${Math.max(6, (row.value / max) * 100)}%`
          return (
            <div key={row.label} className="grid grid-cols-[160px_1fr_70px] items-center gap-3 text-xs">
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
  } = useDashboardData()
  const {
    incidents,
    isLoading: incidentsLoading,
    error: incidentsError,
  } = useThreats(cubexThreatHookOptions)
  const leakCounts = useLeakCounts({
    startDate: dashboardTimeFrame.startDate,
    endDate: dashboardTimeFrame.endDate,
  })
  const breachRecordCounts = useLeakCounts()
  const [landscapeData, setLandscapeData] = useState<LandscapeData | null>(null)
  const [landscapeLoading, setLandscapeLoading] = useState(true)
  const [landscapeError, setLandscapeError] = useState<string | null>(null)
  const [showMoreProducts, setShowMoreProducts] = useState(false)
  const { allowedByProduct, isLoading: productAccessLoading } = useSubscriptionModuleAccess()

  const resolveProductAccess = useCallback(
    (platform: PlatformKey) => ({
      locked: productAccessLoading || !hasPlatformAccess(allowedByProduct, platform),
      accessLoading: productAccessLoading,
    }),
    [allowedByProduct, productAccessLoading],
  )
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

  const productCards: ProductCard[] = [
    {
      title: "CubeSight",
      subtitle: "Attack surface management",
      href: "/cubesight/dashboard",
      platform: "EASM",
      icon: Eye,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      metricLabel: "Total Assets",
      metricValue: formatNumber(totalAssets),
      status: dashboardStatus,
      ...resolveProductAccess("EASM"),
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
      platform: "DRP",
      icon: Shield,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      metricLabel: "Total Incidents",
      metricValue: formatNumber(cubexDashboardIncidents.length),
      status: cubexStatus,
      ...resolveProductAccess("DRP"),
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
      platform: "CUBEINTEL",
      icon: Database,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      metricLabel: "Total Threat Claims",
      metricValue: formatNumber(totalThreatClaims),
      status: landscapeStatus,
      ...resolveProductAccess("CUBEINTEL"),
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
      href: "/cubevision/dashboard",
      platform: "CUBEVISION",
      icon: Sparkles,
      iconTone: "border-primary/20 bg-primary/15 text-primary",
      metricLabel: "Executive Console",
      metricValue: "Ready",
      status: "empty",
      ...resolveProductAccess("CUBEVISION"),
      supportingMetrics: [
        { label: "Visibility", value: "Unified" },
        { label: "Collections", value: "Scoped" },
        { label: "Insights", value: "Ready" },
        { label: "Access", value: "Enabled" },
      ],
    },
  ]
  const defaultProductCards = productCards.filter((card) => card.title !== "CubeVISION")
  const hasHiddenProductCards = defaultProductCards.length < productCards.length

  const attentionCards: AttentionCard[] = [
    {
      title: "Critical Issues",
      description: "Immediate action required across your environment",
      href: "/cubesight/findings",
      platform: "EASM",
      icon: AlertTriangle,
      value: formatNumber(criticalIssues),
      status: getStatus(dashboardLoading, dashboardError, criticalIssues > 0),
      tone: "border-destructive/25 bg-destructive/10 text-destructive shadow-destructive/20",
      ...resolveProductAccess("EASM"),
    },
    {
      title: "Awaiting Feedback",
      description: "CubeX incidents waiting for feedback",
      href: "/cubex/threats-hub",
      platform: "DRP",
      icon: ShieldCheck,
      value: formatNumber(awaitingFeedbackIncidents.length),
      status: getStatus(incidentsLoading, incidentsError, awaitingFeedbackIncidents.length > 0),
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
      ...resolveProductAccess("DRP"),
    },
    {
      title: "New Leaks",
      description: "Infostealer exposure records",
      href: "/cubex/leaks",
      platform: "DRP",
      icon: Database,
      value: formatNumber(infostealerTotal),
      status: leakStatus,
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
      ...resolveProductAccess("DRP"),
    },
    {
      title: "Breach Records",
      description: "Breached credentials records found",
      href: "/cubex/leaks/breached-credentials",
      platform: "DRP",
      icon: Database,
      value: formatNumber(breachedCredentialsTotal),
      status: getStatus(breachRecordCounts.isLoading, breachRecordCounts.error, breachedCredentialsTotal > 0),
      tone: "border-primary/25 bg-primary/10 text-primary shadow-primary/20",
      ...resolveProductAccess("DRP"),
    },
  ]
  const exposureChartAccess = resolveProductAccess("EASM")
  const incidentChartAccess = resolveProductAccess("DRP")
  const intelChartAccess = resolveProductAccess("CUBEINTEL")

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
    <div className={cn(dashboardFont.className, "landing-home min-h-screen overflow-x-hidden bg-background text-foreground")}>
      <div className="landing-page-glow pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_0%,color-mix(in_oklch,var(--primary)_16%,transparent),transparent_28%),radial-gradient(circle_at_86%_12%,color-mix(in_oklch,var(--primary)_10%,transparent),transparent_30%),linear-gradient(180deg,var(--background)_0%,var(--background)_100%)]" />

      <main className="relative z-10 flex w-full flex-col gap-4 px-3 py-4 sm:px-4 lg:px-5">
        <HeroPanel />

        <section className="space-y-3">
          {hasHiddenProductCards ? (
            <div className="flex justify-end">
              <MoreProductsButton
                expanded={showMoreProducts}
                onToggle={() => setShowMoreProducts((current) => !current)}
              />
            </div>
          ) : null}
          <div
            className={cn(
              "grid gap-3 overflow-x-auto pb-1",
              (showMoreProducts || !hasHiddenProductCards)
                ? "grid-cols-[repeat(4,minmax(220px,1fr))]"
                : "grid-cols-[repeat(3,minmax(260px,1fr))]",
            )}
          >
            {(showMoreProducts ? productCards : defaultProductCards).map((card) => (
              <ProductMetricCard key={card.title} card={card} />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Attention Required</h2>
              <p className="mt-1 text-sm text-muted-foreground">Critical items across your security programs</p>
            </div>
            {!exposureChartAccess.locked ? (
              <Link href="/cubesight/findings" className="hidden items-center gap-2 text-sm text-primary transition hover:text-primary/80 sm:flex">
                View all
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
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

          <div className="grid items-stretch gap-2.5 xl:grid-cols-[repeat(3,minmax(0,1fr))]">
            <OperationalGroup
              number="1"
              title="Exposure & Issue Health"
              badge={severityMajorityBadge}
              locked={exposureChartAccess.locked}
              accessLoading={exposureChartAccess.accessLoading}
            >
              <div className="grid flex-1 grid-rows-2 gap-2.5">
                <ChartPanel
                  label="A"
                  title="Issue Severity Breakdown"
                  href="/cubesight/findings"
                  loading={dashboardLoading}
                  contentClassName="pb-2"
                  skeleton={<SeverityOverviewSkeleton />}
                >
                  <SeverityOverviewChart rows={severityChartRows} />
                </ChartPanel>
                <ChartPanel
                  label="B"
                  title="Issue Type Breakdown"
                  href="/cubesight/findings"
                  loading={dashboardLoading}
                  contentClassName="justify-center"
                  skeleton={<DonutChartSkeleton />}
                >
                  <IssueMixChart rows={issueTypeChartRows} />
                </ChartPanel>
              </div>
            </OperationalGroup>

            <OperationalGroup
              number="2"
              title="Incident & Leak Signals"
              badge="Incident and leak exposure"
              locked={incidentChartAccess.locked}
              accessLoading={incidentChartAccess.accessLoading}
            >
              <div className="grid flex-1 grid-rows-2 gap-2.5">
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
                  skeleton={<LeakExposureSkeleton />}
                >
                  <LeakExposureChart rows={leakExposureRows} />
                </ChartPanel>
              </div>
            </OperationalGroup>

            <OperationalGroup
              number="3"
              title="Attack & Sector Exposure"
              badge="Threat patterns and sector exposure"
              locked={intelChartAccess.locked}
              accessLoading={intelChartAccess.accessLoading}
            >
              <div className="flex flex-1 flex-col gap-2.5">
                <IntelMetricStack rows={intelMetricRows} loading={landscapeLoading} />
                <div className="grid flex-1 grid-rows-2 gap-2.5">
                  <Link
                    href="/cubeintel/threat-landscape"
                    className="group/leak-chart h-full rounded-xl border border-border bg-background/35 p-3 transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/10"
                  >
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-foreground">Attack Type Distribution</h4>
                      <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition group-hover/leak-chart:translate-x-0.5 group-hover/leak-chart:text-primary" />
                    </div>
                    <div className="mt-3" aria-busy={landscapeLoading}>
                      {landscapeLoading ? (
                        <HorizontalBarsSkeleton rows={4} />
                      ) : (
                        <HorizontalSignalChart rows={attackTypeRows} emptyLabel="No attack data available" />
                      )}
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