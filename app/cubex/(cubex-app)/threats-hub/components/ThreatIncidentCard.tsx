"use client"

import type React from "react"
import { useState } from "react"
import {
  AlertTriangle,
  Archive,
  Calendar,
  CircleDot,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Loader2,
  MessageSquare,
  ShieldCheck,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import type { Incident } from "@/hooks/use-threats"
import {
  getOrganizationDisplayName,
  type OrganizationBrandFields,
} from "@/lib/organization-brand"
import { cn } from "@/lib/utils"
import {
  formatPlatformSourceLabel,
  getPlatformSourceTheme,
  normalizePlatformSource,
} from "@/lib/platform-source"

const THREAT_HUB_HOVER_CONTENT_CLASS =
  "border border-white/10 bg-[#1e1f23] px-2.5 py-1.5 text-[11px] font-medium text-zinc-100 shadow-lg"

function ThreatHubHoverTooltip({
  content,
  children,
  side = "top",
}: {
  content: React.ReactNode
  children: React.ReactNode
  side?: "top" | "bottom" | "left" | "right"
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        sideOffset={8}
        showArrow={false}
        className={THREAT_HUB_HOVER_CONTENT_CLASS}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  )
}

const severityChipStyles: Record<string, string> = {
  Critical: "border-transparent bg-[#DC2626] text-white",
  High: "border-transparent bg-[#EA580C] text-white",
  Medium: "border-transparent bg-[#CA8A04] text-white",
  Low: "border-transparent bg-[#374151] text-white",
  Info: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

const statusChipStyles: Record<string, string> = {
  Open: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  Investigating: "border-violet-500/40 bg-violet-500/15 text-violet-200",
  "In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "Work In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 cube:text-amber-200",
  "Awaiting Feedback": "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-200 cube:text-sky-200",
  "Takedown Requested": "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  "Takedown Completed": "border-[#0F766E]/50 bg-[#0F766E]/20 text-[#0F766E] dark:border-[#0F766E]/60 dark:bg-[#0F766E]/25 dark:text-teal-200",
  Resolved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Closed: "border-red-500/50 bg-red-500/20 text-red-800 dark:text-red-200 cube:text-red-200",
  "To Check By Customer": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  Approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Monitoring: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

const statusIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  "Awaiting Feedback": Clock,
  "Work In Progress": Loader2,
  "Takedown Completed": ShieldCheck,
  Closed: Archive,
}

function getSeverityDisplay(severity: string): string {
  const normalized = severity.trim().toLowerCase()
  const map: Record<string, string> = {
    critical: "Critical",
    high: "High",
    medium: "Medium",
    low: "Low",
    info: "Info",
    informational: "Info",
  }
  return map[normalized] ?? severity
}

function formatLocalDateParts(value: string | null | undefined): { date: string; time: string } {
  if (!value) return { date: "—", time: "" }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return { date: value, time: "" }

  const pad2 = (n: number) => String(n).padStart(2, "0")
  return {
    date: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`,
    time: `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`,
  }
}

function formatIncidentType(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "—"
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
}

function getExternalThreatHref(value: string | null | undefined): string {
  const trimmed = String(value || "").trim()
  if (!trimmed) return "#"
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed
  if (trimmed.startsWith("//")) return `https:${trimmed}`
  if (trimmed.startsWith("/")) return trimmed
  if (trimmed.includes("@") && !trimmed.includes("/")) return `mailto:${trimmed}`
  return `https://${trimmed}`
}

function getDomainDisplay(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return "—"
  try {
    const href = getExternalThreatHref(trimmed)
    if (/^https?:\/\//i.test(href)) {
      return new URL(href).hostname.replace(/^www\./i, "")
    }
  } catch {
    // fall through
  }
  return trimmed.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0] || trimmed
}

function StatusChip({ status, className = "" }: { status: string; className?: string }) {
  const Icon = statusIcons[status]
  const chipClass = statusChipStyles[status] ?? "border-border bg-muted/30 text-foreground"
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${chipClass} ${className}`}
    >
      {Icon && <Icon className="mr-1.5 h-3.5 w-3.5 shrink-0" />}
      {status}
    </span>
  )
}

function SeverityChip({ severity, className = "" }: { severity: string; className?: string }) {
  const label = getSeverityDisplay(severity)
  const chipClass = severityChipStyles[label] ?? "border-border bg-muted/30 text-foreground"
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${chipClass} ${className}`}
    >
      {label}
    </span>
  )
}

function PlatformSourceBadge({
  platformSource,
  platformSourceLabel,
  platformSourceIconUrl,
  showLabel = false,
}: {
  platformSource: string | null | undefined
  platformSourceLabel?: string | null
  platformSourceIconUrl?: string | null
  showLabel?: boolean
}) {
  const normalized = normalizePlatformSource(platformSource)
  const theme = getPlatformSourceTheme(normalized)
  const [hasIconLoadError, setHasIconLoadError] = useState(false)
  const displayLabel =
    typeof platformSourceLabel === "string" && platformSourceLabel.trim().length > 0
      ? platformSourceLabel.trim()
      : formatPlatformSourceLabel(platformSource)
  const iconUrl =
    typeof platformSourceIconUrl === "string" && platformSourceIconUrl.trim().length > 0
      ? platformSourceIconUrl.trim()
      : ""
  const showBackendIcon = iconUrl.length > 0 && !hasIconLoadError

  return (
    <span
      title={displayLabel}
      aria-label={`Platform source: ${displayLabel}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold ${theme.className}`}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold uppercase">
        {showBackendIcon ? (
          <img
            src={iconUrl}
            alt=""
            className="h-3.5 w-3.5 object-contain"
            loading="lazy"
            onError={() => setHasIconLoadError(true)}
          />
        ) : normalized === "unknown" || normalized === "website" ? (
          <Link2 className="h-3 w-3" />
        ) : (
          theme.shortLabel
        )}
      </span>
      {showLabel && <span>{displayLabel}</span>}
    </span>
  )
}

export function ThreatHubOrgBadge({
  organization,
  size = "sm",
}: {
  organization: OrganizationBrandFields
  size?: "xs" | "sm"
}) {
  const name = getOrganizationDisplayName(organization)
  const avatarSize = size === "xs" ? "h-5 w-5" : "h-6 w-6"

  return (
    <ThreatHubHoverTooltip content={name}>
      <button
        type="button"
        onClick={(event) => event.stopPropagation()}
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-border/50 bg-muted/25 p-0.5 transition hover:border-border hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        <OrganizationAvatar
          organization={organization}
          size="xs"
          className={cn(avatarSize, "border-0")}
        />
      </button>
    </ThreatHubHoverTooltip>
  )
}

function StatCell({
  label,
  icon: Icon,
  children,
}: {
  label: string
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0 px-3 py-2">
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3 w-3 shrink-0 opacity-70" />
        <span>{label}</span>
      </p>
      <div className="mt-1 min-w-0 text-xs font-semibold text-foreground">{children}</div>
    </div>
  )
}

export type ThreatIncidentCardProps = {
  incident: Incident
  isActive: boolean
  isChecked: boolean
  showOrgBadge: boolean
  organization?: OrganizationBrandFields | null
  tagColorByName: Map<string, string>
  fallbackTagColors: string[]
  maxVisibleTags?: number
  canRequestTakedown: boolean
  canCommentOnIncidents: boolean
  commentCount?: number
  onOpen: () => void
  onToggleCheck: () => void
  onCopyId: () => void
  onTagClick: (tag: string) => void
  onRequestTakedown: () => void
  onAddComment: () => void
  onPreviewImage: (src: string) => void
}

export function ThreatIncidentCard({
  incident,
  isActive,
  isChecked,
  showOrgBadge,
  organization,
  tagColorByName,
  fallbackTagColors,
  maxVisibleTags = 3,
  canRequestTakedown,
  canCommentOnIncidents,
  commentCount,
  onOpen,
  onToggleCheck,
  onCopyId,
  onTagClick,
  onRequestTakedown,
  onAddComment,
  onPreviewImage,
}: ThreatIncidentCardProps) {
  const domainTitle = getDomainDisplay(incident.url)
  const externalHref = getExternalThreatHref(incident.url)
  const screenshot = incident.screenshots[0]
  const statusLower = incident.status?.toLowerCase() ?? ""
  const takedownDisabled =
    statusLower === "work in progress" || statusLower === "closed" || statusLower === "takedown completed"
  const resolvedCommentCount = commentCount ?? incident.commentCount ?? incident.comments?.length ?? 0
  const commentActionTooltip =
    resolvedCommentCount > 0
      ? resolvedCommentCount === 1
        ? "1 comment"
        : `${resolvedCommentCount} comments`
      : "Add Comment"
  const takedownLabel =
    statusLower === "takedown completed"
      ? "Takedown Completed"
      : statusLower === "work in progress"
        ? "Takedown Requested"
        : "Request Takedown"
  const visibleTags = incident.tags?.slice(0, maxVisibleTags) ?? []
  const hiddenTags = incident.tags?.slice(maxVisibleTags) ?? []
  const hiddenTagCount = hiddenTags.length

  const stopPropagation = (event: React.MouseEvent) => {
    event.stopPropagation()
  }

  const renderTagButton = (tag: string) => (
    <ThreatHubHoverTooltip key={`${incident.id}-card-tag-${tag}`} content={tag} side="top">
      <button
        type="button"
        onClick={(event) => {
          stopPropagation(event)
          onTagClick(tag)
        }}
        className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border border-border/60 px-2 text-[10px] font-medium text-foreground"
      >
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: tagColorByName.get(tag) || fallbackTagColors[0] }}
        />
        <span className="max-w-[120px] truncate">{tag}</span>
      </button>
    </ThreatHubHoverTooltip>
  )

  return (
    <Card
      className={cn(
        "group relative cursor-pointer gap-0 overflow-hidden rounded-xl border border-border/55 py-0 transition",
        "bg-secondary/70 shadow-[0_1px_2px_rgba(0,0,0,0.18),0_5px_16px_rgba(0,0,0,0.08)]",
        "hover:border-primary/35 hover:bg-secondary/85 hover:shadow-[0_2px_4px_rgba(0,0,0,0.2),0_8px_22px_rgba(0,0,0,0.11)]",
        isActive &&
          "border-primary/45 bg-secondary/90 shadow-[0_2px_6px_rgba(0,0,0,0.22),0_10px_26px_rgba(0,0,0,0.13)] ring-1 ring-primary/20",
      )}
      onClick={onOpen}
    >
      <CardContent className="relative min-w-0 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={onToggleCheck}
                        onClick={stopPropagation}
                        className="shrink-0"
                      />
                      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={(event) => {
                                stopPropagation(event)
                                onCopyId()
                              }}
                              className="flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden text-xs font-semibold text-foreground transition hover:text-primary"
                            >
                              <span className="truncate">INC-{incident.id}</span>
                              <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top">Copy incident ID</TooltipContent>
                        </Tooltip>
                        {showOrgBadge ? (
                          <>
                            <span className="shrink-0 text-xs text-muted-foreground">•</span>
                            <ThreatHubOrgBadge
                              organization={
                                organization ?? {
                                  name: incident.organizationName,
                                  logoUrl: null,
                                }
                              }
                            />
                          </>
                        ) : null}
                      </div>
                    </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pl-6">
                    <a
                      href={externalHref}
                      target="_blank"
                      rel="noreferrer"
                      onClick={stopPropagation}
                      className="inline-flex min-w-0 max-w-full items-center gap-1 text-sm font-semibold text-primary hover:underline"
                    >
                      <span className="min-w-0 truncate">{domainTitle}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>

                    {visibleTags.length > 0 || hiddenTagCount > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {visibleTags.map((tag) => renderTagButton(tag))}
                        {hiddenTagCount > 0 ? (
                          <HoverCard openDelay={150} closeDelay={100}>
                            <HoverCardTrigger asChild>
                              <button
                                type="button"
                                onClick={stopPropagation}
                                className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border border-border/60 px-2 text-[10px] font-medium text-muted-foreground"
                              >
                                <span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/60" />
                                <span>+{hiddenTagCount}</span>
                              </button>
                            </HoverCardTrigger>
                            <HoverCardContent
                              align="start"
                              side="bottom"
                              sideOffset={8}
                              className={`w-auto max-w-sm p-2 ${THREAT_HUB_HOVER_CONTENT_CLASS}`}
                              onClick={stopPropagation}
                            >
                              <div className="flex flex-wrap gap-1.5">
                                {hiddenTags.map((tag) => renderTagButton(tag))}
                              </div>
                            </HoverCardContent>
                          </HoverCard>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2" onClick={stopPropagation}>
                  {canRequestTakedown ? (
                    <Button size="sm" disabled={takedownDisabled} onClick={onRequestTakedown}>
                      {takedownLabel}
                    </Button>
                  ) : null}
                  {canCommentOnIncidents ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="sm" onClick={onAddComment} className="gap-2">
                          <MessageSquare className="h-4 w-4" />
                          Add Comment
                          {resolvedCommentCount > 0 ? (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground">
                              {resolvedCommentCount}
                            </span>
                          ) : null}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top">{commentActionTooltip}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-border/60 sm:grid sm:grid-cols-5 sm:divide-x sm:divide-border">
                <StatCell label="Created At" icon={Calendar}>
                  {(() => {
                    const { date, time } = formatLocalDateParts(incident.added)
                    return (
                      <span className="block leading-snug">
                        <span className="block">{date}</span>
                        {time ? <span className="block">{time}</span> : null}
                      </span>
                    )
                  })()}
                </StatCell>
                <StatCell label="Platform" icon={Globe}>
                  <PlatformSourceBadge
                    platformSource={incident.platformSource}
                    platformSourceLabel={incident.platformSourceLabel}
                    platformSourceIconUrl={incident.platformSourceIconUrl}
                    showLabel
                  />
                </StatCell>
                <StatCell label="Type" icon={Layers}>
                  <span className="line-clamp-2">{formatIncidentType(incident.type)}</span>
                </StatCell>
                <StatCell label="Severity" icon={AlertTriangle}>
                  <SeverityChip severity={incident.severity} />
                </StatCell>
                <StatCell label="Status" icon={CircleDot}>
                  <StatusChip status={incident.status} />
                </StatCell>
              </div>
            </div>

            {screenshot ? (
              <button
                type="button"
                onClick={(event) => {
                  stopPropagation(event)
                  onPreviewImage(screenshot)
                }}
                className="group/preview relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/50 bg-muted/5 md:h-32 md:w-44"
              >
                <img
                  src={screenshot}
                  alt={`Incident ${incident.id} screenshot`}
                  className="h-full w-full object-cover transition duration-200 group-hover/preview:scale-[1.02]"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-semibold text-white opacity-0 transition group-hover/preview:bg-black/30 group-hover/preview:opacity-100">
                  Click to preview
                </span>
              </button>
            ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
