"use client"

import { Badge } from "@/components/ui/badge"

export type NewsAiTags = {
  categories?: string[]
  countries?: string[]
  sectors?: string[]
  threat_actors?: string[]
  ttps?: Array<{
    tactic?: string
    technique_id?: string
    technique_name?: string
  }>
  technologies?: Array<{
    vendor?: string
    product?: string
  }>
  malware?: string[]
  tools?: string[]
  cves?: string[]
  organizations?: string[]
}

type TagSection = {
  title: string
  values: string[]
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

export function formatTechnologyTags(tags?: NewsAiTags): string[] {
  return unique(
    (tags?.technologies || []).map((technology) =>
      [technology.vendor, technology.product].filter(Boolean).join(" "),
    ),
  )
}

export function formatTtpTags(tags?: NewsAiTags): string[] {
  return unique(
    (tags?.ttps || []).map((ttp) => {
      const technique = [ttp.technique_id, ttp.technique_name].filter(Boolean).join(" ")
      return technique || ttp.tactic || ""
    }),
  )
}

export function hasNewsAiTags(tags?: NewsAiTags): boolean {
  if (!tags) return false
  return getNewsAiTagSections(tags).some((section) => section.values.length > 0)
}

export function getNewsAiTagSections(tags?: NewsAiTags): TagSection[] {
  return [
    { title: "Categories", values: unique(tags?.categories || []) },
    { title: "Countries", values: unique(tags?.countries || []) },
    { title: "Sectors", values: unique(tags?.sectors || []) },
    { title: "Threat Actors", values: unique(tags?.threat_actors || []) },
    { title: "TTPs", values: formatTtpTags(tags) },
    { title: "Technologies", values: formatTechnologyTags(tags) },
    { title: "Malware", values: unique(tags?.malware || []) },
    { title: "Tools", values: unique(tags?.tools || []) },
    { title: "CVEs", values: unique(tags?.cves || []) },
    { title: "Organizations", values: unique(tags?.organizations || []) },
  ]
}

export function getCompactNewsTagBadges(tags?: NewsAiTags): string[] {
  if (!tags) return []

  const allLabels = unique(getNewsAiTagSections(tags).flatMap((section) => section.values))
  const visibleLabels = allLabels.slice(0, 5)
  const hiddenCount = allLabels.length - visibleLabels.length

  return hiddenCount > 0 ? [...visibleLabels, `+${hiddenCount} more`] : visibleLabels
}

export function NewsAiTagBadges({ labels, className = "" }: { labels: string[]; className?: string }) {
  if (labels.length === 0) return null

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {labels.map((label) => (
        <Badge
          key={label}
          variant="secondary"
          className="rounded-full border border-primary/10 bg-primary/10 text-[11px] font-normal text-foreground"
        >
          {label}
        </Badge>
      ))}
    </div>
  )
}

export function NewsAiTagsPanel({
  tags,
}: {
  tags?: NewsAiTags
}) {
  const sections = getNewsAiTagSections(tags).filter((section) => section.values.length > 0)

  if (sections.length === 0) return null

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">AI Tags</h3>
      {sections.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {sections.map((section) => (
            <div key={section.title} className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {section.title}
              </p>
              <NewsAiTagBadges labels={section.values} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
