import { apiClient } from "@/lib/api-client"
import { transformAssets, type AssetRow } from "@/lib/asset-transform"

export type CubeSightReportLanguage = "English" | "Arabic"

export type AssetsInventoryCounts = {
  domains: number
  hostnames: number
  ips: number
  openPorts: number
  certificates: number
  websites: number
  technologies: number
  dns: number
  executives: number
  socialMedia: number
}

export type AssetsInventoryReportPayload = {
  orgName: string
  period?: string
  generatedDate?: string
  language?: CubeSightReportLanguage
  counts: AssetsInventoryCounts
  domains: string[][]
  hostnames: string[][]
  ips: string[][]
  ports: string[][]
  dns: string[][]
  websites: string[][]
  certificates: string[][]
  technologies: string[][]
  executives: string[][]
  socialMedia: string[][]
  format?: "pdf"
}

const ASSET_ENDPOINTS = {
  domains: "/cs-domains",
  hosts: "/cs-hostnames",
  ips: "/cs-ips",
  portsServices: "/cs-open-ports",
  certificates: "/cs-certificates",
  webAssets: "/cs-websites",
  technologies: "/cs-technologies",
  dns: "/cs-dns-records",
  executives: "/cs-executives",
  social: "/cs-social-media-profiles",
} as const

type AssetFetchKey = keyof typeof ASSET_ENDPOINTS

function cell(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value.trim()
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  return ""
}

function formatReportDate(language: CubeSightReportLanguage): string {
  const locale = language === "Arabic" ? "ar-SA" : "en-US"
  return new Date().toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

async function fetchAllAssetPages(endpoint: string, orgId: string): Promise<any[]> {
  const limit = 100
  const first = await apiClient.getAssetListPaginated(endpoint, orgId, 1, limit)
  if (first.error) {
    throw new Error(first.error)
  }
  const total = first.data?.total ?? first.data?.data.length ?? 0
  const rows = [...(first.data?.data ?? [])]
  const totalPages = Math.max(1, Math.ceil(total / limit))
  for (let page = 2; page <= totalPages; page += 1) {
    const response = await apiClient.getAssetListPaginated(endpoint, orgId, page, limit)
    if (response.error) {
      throw new Error(response.error)
    }
    rows.push(...(response.data?.data ?? []))
  }
  return rows
}

function joinPorts(row: AssetRow): string {
  const ports = Array.isArray(row.openPorts) ? row.openPorts : []
  const values = ports
    .map((entry) => {
      if (typeof entry === "string" || typeof entry === "number") return String(entry)
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>
        if (record.port != null) return String(record.port)
        if (typeof record.service_name === "string") return record.service_name
        if (typeof record.service === "string") return record.service
      }
      return ""
    })
    .filter(Boolean)
  return values.join(", ")
}

function joinTechnologies(row: AssetRow): string {
  const stack = Array.isArray(row.techStack)
    ? row.techStack
    : Array.isArray(row.technologyStack)
      ? row.technologyStack
      : []
  const values = stack
    .map((entry) => {
      if (typeof entry === "string") return entry
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>
        return cell(record.name ?? record.technology ?? record.product_name)
      }
      return ""
    })
    .filter(Boolean)
  return values.join(", ")
}

function domainRow(row: AssetRow): string[] {
  return [cell(row.name), cell(row.status || "Active"), cell(row.registrar), cell(row.expirationDate)]
}

function hostnameRow(row: AssetRow): string[] {
  return [cell(row.name), cell(row.domain), cell(row.resolvedIp || row.ip), cell(row.status || "Active")]
}

function ipRow(row: AssetRow): string[] {
  return [
    cell(row.name),
    cell(row.cloudProvider || row.asnOrg || row.ispName),
    cell(row.country || row.countryName),
    joinPorts(row),
  ]
}

function portRow(row: AssetRow): string[] {
  const service =
    cell(row.serviceName) ||
    cell(row.name) ||
    (cell(row.protocol) === "443" ? "HTTPS" : cell(row.protocol) === "80" ? "HTTP" : "")
  return [cell(row.asset || row.host), cell(row.port), service, cell(row.serviceTier || row.protocol || "Standard")]
}

function dnsRow(row: AssetRow): string[] {
  return [cell(row.name), cell(row.recordType || row.type), cell(row.value), cell(row.ttl)]
}

function websiteRow(row: AssetRow): string[] {
  const url = cell(row.url || row.name)
  const status = cell(row.httpStatus || row.status)
  return [url, cell(row.assetType || "Website"), status, joinTechnologies(row)]
}

function certificateRow(row: AssetRow): string[] {
  return [cell(row.name), cell(row.issuer), cell(row.validTo || row.expiry), cell(row.status)]
}

function technologyRow(row: AssetRow): string[] {
  const usage = cell(row.coverage) || cell(row.assetsIp) || "—"
  return [cell(row.productName || row.name), cell(row.category || row.stack), usage]
}

function executiveRow(row: AssetRow): string[] {
  return [cell(row.name), cell(row.position || row.role), cell(row.currentlyWorking), cell(row.socialMediaProfiles)]
}

function socialMediaRow(row: AssetRow): string[] {
  return [
    cell(row.profileUrl || row.name),
    cell(row.platform),
    cell(row.firstName),
    cell(row.verification || row.status),
  ]
}

function toRows(
  rawAssets: any[],
  assetType: AssetFetchKey,
  organizationName: string,
  mapRow: (row: AssetRow) => string[],
): string[][] {
  const transformed = transformAssets(rawAssets, assetType === "hosts" ? "hosts" : assetType, organizationName)
  return transformed.map(mapRow)
}

export async function buildAssetsInventoryReportPayload(options: {
  orgId: string
  orgName: string
  period: string
  language: CubeSightReportLanguage
  format?: "pdf"
}): Promise<AssetsInventoryReportPayload> {
  const { orgId, orgName, period, language, format } = options

  const [
    domainsRaw,
    hostnamesRaw,
    ipsRaw,
    portsRaw,
    certificatesRaw,
    websitesRaw,
    technologiesRaw,
    dnsRaw,
    executivesRaw,
    socialRaw,
  ] = await Promise.all([
    fetchAllAssetPages(ASSET_ENDPOINTS.domains, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.hosts, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.ips, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.portsServices, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.certificates, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.webAssets, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.technologies, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.dns, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.executives, orgId),
    fetchAllAssetPages(ASSET_ENDPOINTS.social, orgId),
  ])

  const domains = toRows(domainsRaw, "domains", orgName, domainRow)
  const hostnames = toRows(hostnamesRaw, "hosts", orgName, hostnameRow)
  const ips = toRows(ipsRaw, "ips", orgName, ipRow)
  const ports = toRows(portsRaw, "portsServices", orgName, portRow)
  const certificates = toRows(certificatesRaw, "certificates", orgName, certificateRow)
  const websites = toRows(websitesRaw, "webAssets", orgName, websiteRow)
  const technologies = toRows(technologiesRaw, "technologies", orgName, technologyRow)
  const dns = toRows(dnsRaw, "dns", orgName, dnsRow)
  const executives = toRows(executivesRaw, "executives", orgName, executiveRow)
  const socialMedia = toRows(socialRaw, "social", orgName, socialMediaRow)

  const counts: AssetsInventoryCounts = {
    domains: domains.length,
    hostnames: hostnames.length,
    ips: ips.length,
    openPorts: ports.length,
    certificates: certificates.length,
    websites: websites.length,
    technologies: technologies.length,
    dns: dns.length,
    executives: executives.length,
    socialMedia: socialMedia.length,
  }

  return {
    orgName,
    period,
    generatedDate: formatReportDate(language),
    language,
    counts,
    domains,
    hostnames,
    ips,
    ports,
    dns,
    websites,
    certificates,
    technologies,
    executives,
    socialMedia,
    ...(format ? { format } : {}),
  }
}
