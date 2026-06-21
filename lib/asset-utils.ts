import type { Organization } from "@/hooks/use-organizations"
import type { AssetListRow } from "@/types/assets"
import { formatUserFacingErrorMessage } from "@/lib/user-facing-error-messages"

const severityTags = ["Critical", "High", "Medium", "Low"]

/** Resolve backend `org_id` string from org list + numeric or string hints. */
export function resolveOrganizationOrgId(
  organizations: Organization[],
  hint?: { orgId?: string | null; numericId?: number | null },
): string | undefined {
  const trimmed = hint?.orgId?.trim()
  if (trimmed) {
    const match = organizations.find((o) => o.id === trimmed)
    return match?.id ?? trimmed
  }
  const numeric = hint?.numericId
  if (numeric != null && Number.isFinite(numeric)) {
    const byNumeric = organizations.find((o) => o.numericId === numeric)
    if (byNumeric) return byNumeric.id
    const byId = organizations.find((o) => Number(o.id) === numeric)
    if (byId) return byId.id
  }
  return undefined
}

export function formatAssetRequestError(error: string): string {
  const normalized = error.trim().toLowerCase()
  if (normalized.includes("org_id is required")) {
    return "Please select an organization before submitting this request."
  }
  return formatUserFacingErrorMessage(error)
}

export function collectAssetRows(organizations: Organization[]): AssetListRow[] {
  const rows: AssetListRow[] = []
  organizations.forEach((org) => {
    const report = org.lastAssetScanResult
    if (!report) return
    const scanDate = new Date(report.scanTimestamp)
    report.subdomains.forEach((subdomain, idx) => {
      const tags = new Set<string>()
      subdomain.cloudExposures.forEach((exposure) => tags.add(exposure.type.toUpperCase()))
      subdomain.issues.forEach((issue) => tags.add(issue.severity))
      const technologies = collectTechnologies(subdomain.services)
      const riskScore = subdomain.riskScore
      const criticality = riskScore >= 80 ? "critical" : riskScore >= 60 ? "high" : riskScore >= 40 ? "medium" : "low"
      rows.push({
        id: `${org.id}-${subdomain.host}-${idx}`,
        organization: org.name,
        name: subdomain.host,
        domain: org.primaryDomain ?? subdomain.host,
        ip: subdomain.ips[0] ?? "N/A",
        type: "Host",
        technology: technologies.join(", ") || "Unknown",
        tags: tags.size > 0 ? [...tags] : ["Discovered"],
        owner: org.primaryContact || "Security Team",
        firstSeen: scanDate.toISOString().split("T")[0],
        lastSeen: scanDate.toISOString(),
        riskScore,
        status: subdomain.cloudExposures.length > 0 ? "unmanaged" : "managed",
        criticality,
        category: "host",
        detail: {
          subdomain,
        },
      })

      subdomain.ips.forEach((ipAddr, ipIndex) => {
        rows.push({
          id: `${org.id}-${subdomain.host}-ip-${ipIndex}`,
          organization: org.name,
          name: `${subdomain.host} • ${ipAddr}`,
          domain: org.primaryDomain ?? subdomain.host,
          ip: ipAddr,
          type: "IP Endpoint",
          technology: technologies.join(", ") || "Unknown",
          tags: ["IP"],
          owner: org.primaryContact || "Security Team",
          firstSeen: scanDate.toISOString().split("T")[0],
          lastSeen: scanDate.toISOString(),
          riskScore: Math.min(100, Math.round(riskScore * 0.8)),
          status: "managed",
          criticality,
          category: "ip",
          detail: {
            subdomain,
            ip: ipAddr,
          },
        })
      })

      subdomain.services.forEach((service, svcIndex) => {
        rows.push({
          id: `${org.id}-${subdomain.host}-svc-${svcIndex}`,
          organization: org.name,
          name: `${subdomain.host} • Port ${service.port}`,
          domain: org.primaryDomain ?? subdomain.host,
          ip: subdomain.ips[0] ?? "N/A",
          type: service.service?.toUpperCase() ?? "Service",
          technology: service.http?.technologies.join(", ") || service.banner || "Unknown",
          tags: [service.protocol.toUpperCase()],
          owner: org.primaryContact || "Security Team",
          firstSeen: scanDate.toISOString().split("T")[0],
          lastSeen: scanDate.toISOString(),
          riskScore: Math.min(100, Math.round(riskScore * 0.9)),
          status: service.port === 22 || service.port === 3389 ? "unmanaged" : "managed",
          criticality,
          category: "service",
          detail: {
            subdomain,
            service,
          },
        })
      })

      const techList = collectTechnologies(subdomain.services)
      techList.forEach((tech, techIndex) => {
        rows.push({
          id: `${org.id}-${subdomain.host}-tech-${techIndex}`,
          organization: org.name,
          name: `${subdomain.host} • ${tech}`,
          domain: org.primaryDomain ?? subdomain.host,
          ip: subdomain.ips[0] ?? "N/A",
          type: "Technology",
          technology: tech,
          tags: ["Technology"],
          owner: org.primaryContact || "Security Team",
          firstSeen: scanDate.toISOString().split("T")[0],
          lastSeen: scanDate.toISOString(),
          riskScore: Math.min(100, Math.round(riskScore * 0.7)),
          status: "managed",
          criticality,
          category: "technology",
          detail: {
            subdomain,
            technology: tech,
          },
        })
      })
    })
  })
  return rows
}

export function summarizeAssets(rows: AssetListRow[]) {
  const categoryCounts = rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.category] = (acc[row.category] ?? 0) + 1
    return acc
  }, {})
  const severityCounts = rows.reduce(
    (acc, row) => {
      row.tags.forEach((tag) => {
        const key = tag.toLowerCase()
        if (severityTags.some((sev) => sev.toLowerCase() === key)) {
          acc[key] = (acc[key] ?? 0) + 1
        }
      })
      return acc
    },
    {} as Record<string, number>,
  )
  return { categoryCounts, severityCounts }
}

function collectTechnologies(services: AssetListRow["detail"]["subdomain"]["services"]) {
  const technologies = new Set<string>()
  services.forEach((svc) => {
    if (svc.service && svc.service !== "unknown") technologies.add(svc.service.toUpperCase())
    svc.http?.technologies.forEach((tech) => technologies.add(tech))
    if (svc.http?.framework) technologies.add(svc.http.framework)
  })
  return [...technologies]
}

import type { ScanReport } from "@/types/scan"
