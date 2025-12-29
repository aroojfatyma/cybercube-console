import mockOrganizations from "@/src/mock/organizations.json"
import mockDomains from "@/src/mock/assets.domains.json"
import mockHosts from "@/src/mock/assets.hosts.json"
import mockIssues from "@/src/mock/issues.json"
import type { IssueScanResult, ScanIssue, ScanReport, SubdomainFinding } from "@/types/scan"
import type { Organization } from "@/hooks/use-organizations"

type HostIndex = Record<string, string[]>

type MockDomain = Omit<SubdomainFinding, "dns" | "ips"> &
  Partial<Pick<SubdomainFinding, "dns" | "ips">>

const hostIndex = mockHosts as HostIndex
const domains = mockDomains as MockDomain[]
const issues = mockIssues as ScanIssue[]

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const buildSubdomains = () => {
  return domains.map((domain) => {
    const ips = domain.ips ?? hostIndex[domain.host] ?? []
    return {
      ...domain,
      ips,
      dns: {
        A: ips,
        AAAA: [],
        MX: [],
        TXT: [],
        NS: [],
        ...domain.dns,
      },
    } as SubdomainFinding
  })
}

const buildAssetReport = (domain: string, scanTimestamp: string): ScanReport => {
  const subdomains = buildSubdomains()
  const uniqueIPs = new Set(subdomains.flatMap((sub) => sub.ips))
  const openPorts: Record<number, number> = {}
  const technologies = new Set<string>()
  let cloudExposures = 0
  let totalRisk = 0

  subdomains.forEach((sub) => {
    totalRisk += sub.riskScore
    cloudExposures += sub.cloudExposures.length
    sub.services.forEach((service) => {
      openPorts[service.port] = (openPorts[service.port] ?? 0) + 1
      service.http?.technologies.forEach((tech) => technologies.add(tech))
      if (service.http?.framework) technologies.add(service.http.framework)
    })
  })

  const overallRiskScore = subdomains.length ? Math.round(totalRisk / subdomains.length) : 0

  return {
    domain,
    scanTimestamp,
    subdomains,
    issues,
    aggregate: {
      uniqueIPs: uniqueIPs.size,
      openPorts: Object.entries(openPorts).map(([port, count]) => ({ port: Number(port), count })),
      technologies: [...technologies],
      cloudExposures,
      overallRiskScore,
    },
  }
}

const buildIssueReport = (organizationId: string, scanTimestamp: string): IssueScanResult => {
  const summary = issues.reduce(
    (acc, issue) => {
      switch (issue.severity) {
        case "Critical":
          acc.critical += 1
          break
        case "High":
          acc.high += 1
          break
        case "Medium":
          acc.medium += 1
          break
        case "Low":
          acc.low += 1
          break
        default:
          break
      }
      return acc
    },
    { critical: 0, high: 0, medium: 0, low: 0, newIssues: 1, resolvedIssues: 0 },
  )

  return {
    organizationId,
    assetsScanned: domains.length,
    issues,
    summary,
    completedAt: scanTimestamp,
    scanTimestamp,
  }
}

export const mockScanTimestamps = () => {
  const now = Date.now()
  return {
    asset: new Date(now - 1000 * 60 * 60 * 6).toISOString(),
    issue: new Date(now - 1000 * 60 * 30).toISOString(),
  }
}

export const loadMockOrganizations = (): Organization[] => {
  const timestamps = mockScanTimestamps()

  return (mockOrganizations as Organization[]).map((org) => {
    const assetReport = buildAssetReport(org.primaryDomain ?? "example.com", timestamps.asset)
    const issueReport = buildIssueReport(org.id, timestamps.issue)
    return {
      ...org,
      assets: assetReport.subdomains.length,
      criticalIssues: issueReport.summary.critical + issueReport.summary.high,
      assetScanStatus: "Completed",
      issueScanStatus: "Completed",
      lastAssetScan: timestamps.asset,
      lastIssueScan: timestamps.issue,
      lastAssetScanResult: assetReport,
      lastIssueScanResult: issueReport,
      scanHistory: [],
    }
  })
}

export const queueMockScan = async (params: {
  type: "assets" | "issues"
  organizationId: string
  domain: string
}) => {
  const scanTimestamp = new Date().toISOString()
  await delay(650)
  if (params.type === "assets") {
    return buildAssetReport(params.domain, scanTimestamp)
  }
  return buildIssueReport(params.organizationId, scanTimestamp)
}
