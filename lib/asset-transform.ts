/**
 * Transform API asset responses to UI format
 */

// Define AssetRow type locally to avoid circular dependency
export type AssetRow = {
  id: string
  name: string
  organization: string
  status: string
  risk: "Low" | "Medium" | "High"
  lastSeen: string
  detail: {
    metadata: { label: string; value: string }[]
    riskIndicators: string[]
    relationships: { label: string; items: string[] }[]
    timeline: { label: string; value: string }[]
    notes: string[]
    tags: string[]
  }
  [key: string]: string | any
}

export type AssetType =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

interface ApiAsset {
  id: number
  org_id?: string | number
  organization_id?: number
  organization?: { id?: number; [key: string]: any }
  [key: string]: any
}

function getNumericOrganizationId(asset: ApiAsset): number | undefined {
  const n =
    asset.organization_id ??
    (typeof asset.organization?.id === "number" ? asset.organization.id : undefined) ??
    (asset.org_id != null ? Number(asset.org_id) : undefined)
  return typeof n === "number" && !Number.isNaN(n) ? n : undefined
}

export function transformAssets(
  apiAssets: ApiAsset[],
  assetType: AssetType,
  organizationName: string
): AssetRow[] {
  if (!Array.isArray(apiAssets) || apiAssets.length === 0) {
    return []
  }

  return apiAssets.map((asset) => {
    // Get status based on asset type
    const getStatus = () => {
      if (assetType === "domains") {
        return asset.domain_status || "Active"
      }
      return asset.status || "Active"
    }

    // Extract organization name from asset (prioritize brandName, then organization_name, then fallback)
    const assetOrgName = asset.organization?.brandName || 
                         asset.organization?.organization_name || 
                         asset.organization?.name ||
                         organizationName

    const baseRow: AssetRow = {
      id: asset.id?.toString() || `asset-${Math.random()}`,
      name: "",
      organization: assetOrgName,
      status: getStatus(),
      risk: determineRisk(asset, assetType),
      lastSeen: asset.last_seen || asset.updated_date || new Date().toISOString().split("T")[0],
      detail: {
        metadata: [],
        riskIndicators: [],
        relationships: [],
        timeline: [],
        notes: [],
        tags: asset.tags || [],
      },
    }

    switch (assetType) {
      case "domains":
        return transformDomain(asset, baseRow)
      case "hosts":
        return transformHostname(asset, baseRow)
      case "ips":
        return transformIp(asset, baseRow)
      case "portsServices":
        return transformOpenPort(asset, baseRow)
      case "certificates":
        return transformCertificate(asset, baseRow)
      case "webAssets":
        return transformWebsite(asset, baseRow)
      case "thirdPartyWebsites":
        return transformThirdPartyWebsite(asset, baseRow)
      case "technologies":
        return transformTechnology(asset, baseRow)
      case "dns":
        return transformDnsRecord(asset, baseRow)
      case "bins":
        return transformCardBin(asset, baseRow)
      case "executives":
        return transformExecutive(asset, baseRow)
      case "social":
        return transformSocialMedia(asset, baseRow)
      default:
        return baseRow
    }
  })
}

function determineRisk(asset: ApiAsset, assetType: AssetType): "Low" | "Medium" | "High" {
  // Get status based on asset type
  let status: string | undefined
  if (assetType === "domains") {
    status = asset.domain_status
  } else {
    status = asset.status
  }

  // Simple risk determination logic - can be enhanced
  if (status === "Expired" || status === "Deprecated" || status === "expired") return "High"
  if (status === "Monitoring" || status === "Expiring Soon" || status === "monitoring") return "Medium"
  
  // Check expiration date for domains
  if (assetType === "domains" && asset.expiration_date) {
    const expiryDate = new Date(asset.expiration_date)
    const now = new Date()
    const daysUntilExpiry = Math.floor((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    if (daysUntilExpiry < 0) return "High" // Already expired
    if (daysUntilExpiry < 30) return "Medium" // Expiring soon
  }
  
  // Certificate expiry risk from enrich fields
  if (assetType === "certificates") {
    const isExpired = asset.is_expired === true
    const expiryRaw = asset.valid_to || asset.expiration_date
    if (isExpired) return "High"
    if (expiryRaw) {
      const expiryDate = new Date(expiryRaw)
      if (!Number.isNaN(expiryDate.getTime())) {
        const daysUntilExpiry = Math.floor((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        if (daysUntilExpiry < 0) return "High"
        if (daysUntilExpiry < 30) return "Medium"
      }
    }
    if (asset.is_self_signed === true) return "Medium"
  }

  return "Low"
}

function formatEnrichmentTagName(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function listTagDetails(tags?: unknown): { key: string; name: string }[] {
  if (!Array.isArray(tags)) return []
  return tags
    .filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
    .map((tag) => ({ key: tag, name: formatEnrichmentTagName(tag) }))
}

function recordTagDetails(
  tags?: Record<string, unknown> | null,
): { key: string; name: string; value?: boolean; evidence?: string }[] {
  if (!tags || typeof tags !== "object") return []
  return Object.entries(tags).map(([key, value]) => {
    const nested =
      value && typeof value === "object"
        ? (value as { value?: boolean; evidence?: string })
        : {}
    return {
      key,
      name: formatEnrichmentTagName(key),
      value: nested.value,
      evidence: nested.evidence,
    }
  })
}

function transformDomain(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  const expiryDate = asset.expiration_date ? new Date(asset.expiration_date) : null
  const isExpired = expiryDate ? expiryDate < new Date() : false
  const expiryStatus = isExpired ? "Expired" : expiryDate ? "Active" : "Unknown"
  
  // Map domain_status to display status
  const displayStatus = asset.domain_status === "active" ? "Active" : 
                       asset.domain_status === "expired" ? "Expired" :
                       asset.domain_status || baseRow.status

  // Extract nameservers - handle both array and single value
  let nameservers = Array.isArray(asset.nameservers) 
    ? asset.nameservers 
    : asset.nameservers 
      ? [asset.nameservers] 
      : []

  // Fallback: derive from completeDnsRecord.dnsRecords (NS type)
  const dnsRecords = asset.completeDnsRecord?.dnsRecords
  if (nameservers.length === 0 && Array.isArray(dnsRecords)) {
    const nsRecords = dnsRecords.filter((r: any) => r.dnsType === "NS")
    nameservers = nsRecords.map((r: any) => r.singleName?.replace(/\.$/, "") || r.rawText?.split(/\s+/).pop()?.replace(/\.$/, "") || "").filter(Boolean)
  }

  const associatedIps = Array.isArray(asset.associated_ips) ? asset.associated_ips : []
  let primaryIp = associatedIps.length > 0
    ? (typeof associatedIps[0] === "string" ? associatedIps[0] : (associatedIps[0] as any)?.ip_address || (associatedIps[0] as any)?.ip || "")
    : ""
  // Fallback: A record from completeDnsRecord.dnsRecords
  if (!primaryIp && Array.isArray(dnsRecords)) {
    const aRecord = dnsRecords.find((r: any) => r.dnsType === "A")
    primaryIp = aRecord?.address || ""
  }

  // DNS arrays: use direct fields when present, else derive from completeDnsRecord.dnsRecords
  let dnsMxRecords: any[] = Array.isArray(asset.dns_mx_records) ? asset.dns_mx_records : []
  let dnsTxtRecords: any[] = Array.isArray(asset.dns_txt_records) ? asset.dns_txt_records : []
  let dnsCnameRecords: any[] = Array.isArray(asset.dns_cname_records) ? asset.dns_cname_records : []
  if (Array.isArray(dnsRecords)) {
    if (dnsMxRecords.length === 0) {
      dnsMxRecords = dnsRecords
        .filter((r: any) => r.dnsType === "MX")
        .map((r: any) => r.target?.replace(/\.$/, "") || r.rawText || "")
    }
    if (dnsTxtRecords.length === 0) {
      dnsTxtRecords = dnsRecords
        .filter((r: any) => r.dnsType === "TXT" || r.dnsType === "SPF")
        .flatMap((r: any) => (Array.isArray(r.strings) ? r.strings : [r.rawText].filter(Boolean)))
    }
    if (dnsCnameRecords.length === 0) {
      dnsCnameRecords = dnsRecords
        .filter((r: any) => r.dnsType === "CNAME")
        .map((r: any) => r.target?.replace(/\.$/, "") || r.rawText || "")
    }
  }

  const firstSeenFormatted = asset.first_seen
    ? (typeof asset.first_seen === "string" && asset.first_seen.includes("T") ? asset.first_seen.split("T")[0] : String(asset.first_seen))
    : ""

  // Normalize date strings for display (API may send ISO or "YYYY-MM-DD HH:mm:ss")
  const normDate = (v: string | null | undefined) => {
    if (v == null || v === "") return ""
    const s = typeof v === "string" ? v : String(v)
    return s.includes("T") ? s.split("T")[0] : s.split(" ")[0] || s
  }

  const primaryTag = typeof asset.tag === "string" ? asset.tag : ""
  const tags = Array.isArray(asset.tags)
    ? asset.tags.filter((t: unknown): t is string => typeof t === "string")
    : primaryTag
      ? [primaryTag]
      : []
  const tagDetails = Array.isArray(asset.tag_details)
    ? asset.tag_details
    : listTagDetails(tags)
  const enrichmentTags =
    asset.enrichment_tags && typeof asset.enrichment_tags === "object"
      ? asset.enrichment_tags
      : null
  const enrichmentTagDetails = Array.isArray(asset.enrichment_tag_details)
    ? asset.enrichment_tag_details
    : recordTagDetails(enrichmentTags)
  const securityPolicy =
    asset.security_policy && typeof asset.security_policy === "object"
      ? asset.security_policy
      : null
  const registrantContact =
    asset.registrant_contact && typeof asset.registrant_contact === "object"
      ? asset.registrant_contact
      : null
  const domainRegistrar =
    asset.domain_registrar && typeof asset.domain_registrar === "object"
      ? asset.domain_registrar
      : null
  const webHostingScan =
    asset.web_hosting_scan && typeof asset.web_hosting_scan === "object"
      ? asset.web_hosting_scan
      : null
  const completeWhoisResponse =
    asset.completeWhoisResponse ?? asset.complete_whois_response ?? null
  const completeDnsRecord = asset.completeDnsRecord ?? asset.complete_dns_record ?? null
  const easmAssetScore =
    asset.easm_asset_score != null && asset.easm_asset_score !== ""
      ? Number(asset.easm_asset_score)
      : null
  const registrarFromObject =
    (domainRegistrar as { registrar_name?: string; normalized_name?: string; name?: string } | null)
      ?.registrar_name ||
    (domainRegistrar as { normalized_name?: string } | null)?.normalized_name ||
    (domainRegistrar as { name?: string } | null)?.name ||
    ""

  const numericOrgId = getNumericOrganizationId(asset)
  return {
    ...baseRow,
    name: asset.domain_name || asset.domain || "",
    orgId: numericOrgId != null ? String(numericOrgId) : (asset.org_id != null ? String(asset.org_id) : ""),
    organizationId: numericOrgId,
    status: displayStatus,
    registrar: asset.registrar || registrarFromObject || "",
    dnsProvider: nameservers[0] || "",
    tld: asset.domain_name?.split(".").pop() || "",
    expiryStatus: expiryStatus,
    expirationDate: normDate(asset.expiration_date) || asset.expiration_date || "",
    creationDate: normDate(asset.creation_date) || asset.creation_date || "",
    updatedDate: normDate(asset.updated_date) || asset.updated_date || "",
    firstSeen: firstSeenFormatted,
    ipAddress: primaryIp,
    domainStatus: asset.domain_status || "",
    securityReputation: asset.security_reputation || null,
    registrantName:
      asset.registrant_name ||
      (registrantContact as { name?: string } | null)?.name ||
      "",
    registrantEmail:
      asset.registrant_email ||
      (registrantContact as { email_address?: string; email?: string } | null)?.email_address ||
      (registrantContact as { email?: string } | null)?.email ||
      "",
    registrantOrg:
      asset.registrant_org ||
      (registrantContact as { company?: string; organization?: string } | null)?.company ||
      (registrantContact as { organization?: string } | null)?.organization ||
      "",
    nameservers: nameservers,
    associatedIps: Array.isArray(asset.associated_ips) ? asset.associated_ips : [],
    dnsMxRecords,
    dnsTxtRecords,
    dnsCnameRecords,
    certificates: Array.isArray(asset.certificates) ? asset.certificates : [],
    subdomains: Array.isArray(asset.subdomains) ? asset.subdomains : [],
    scanStatus: asset.scan_status || "",
    lastScanAt: asset.last_scan_at || "",
    scanMetadata: asset.scan_metadata || null,
    // Asset enrichment fields (cs-asset-enrichment / cs_domains)
    tag: primaryTag,
    tagName: asset.tag_name || (primaryTag ? formatEnrichmentTagName(primaryTag) : ""),
    tagType: asset.tag_type || "",
    tags,
    tagDetails,
    enrichmentTags,
    enrichmentTagDetails,
    securityPolicy,
    registrantContact,
    domainRegistrar,
    webHostingScan,
    completeWhoisResponse,
    completeDnsRecord,
    easmAssetScore: easmAssetScore != null && !Number.isNaN(easmAssetScore) ? easmAssetScore : null,
    detail: {
      ...baseRow.detail,
      tags,
      metadata: [
        { label: "Domain", value: asset.domain_name || "" },
        { label: "Registrar", value: asset.registrar || registrarFromObject || "-" },
        { label: "DNS Provider", value: nameservers[0] || "-" },
        { label: "Expiry Status", value: expiryStatus },
        { label: "Domain Status", value: displayStatus },
        ...(primaryTag
          ? [{ label: "Primary Tag", value: asset.tag_name || formatEnrichmentTagName(primaryTag) }]
          : []),
        ...(easmAssetScore != null && !Number.isNaN(easmAssetScore)
          ? [{ label: "EASM Score", value: String(easmAssetScore) }]
          : []),
      ],
      riskIndicators: isExpired || asset.domain_status === "expired" ? ["Domain expired"] : [],
      relationships: [
        { label: "Subdomains", items: asset.subdomains?.map((s: any) => s.hostname || s.domain_name || s) || [] },
        { label: "Linked IPs", items: (Array.isArray(asset.associated_ips) && asset.associated_ips.length > 0) ? asset.associated_ips : (primaryIp ? [primaryIp] : []) },
      ],
      timeline: [
        { label: "Discovered", value: firstSeenFormatted || normDate(asset.first_seen) || "-" },
        { label: "Last Seen", value: normDate(asset.last_seen) || "-" },
        ...(expiryDate ? [{ label: "Expiration", value: expiryDate.toISOString().split("T")[0] }] : []),
        ...(asset.creation_date ? [{ label: "Created", value: normDate(asset.creation_date) }] : []),
        ...(asset.last_scan_at ? [{ label: "Last Scan", value: normDate(asset.last_scan_at) }] : []),
      ],
    },
  }
}

function transformHostname(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract domain name from various possible structures
  // First try organization.domain, then asset.domain, then extract from hostname
  let domainName = asset.organization?.domain || 
                   asset.domain?.domain_name || 
                   asset.domain?.name?.name || 
                   asset.domain_name || 
                   ""
  
  // If domain is still empty, try to extract from hostname (e.g., "*.wadaie.com" -> "wadaie.com")
  if (!domainName && asset.hostname) {
    const hostname = asset.hostname
    // Remove wildcard prefix if present
    const cleaned = hostname.replace(/^\*\./, "")
    // Extract domain (everything after the first dot, or the whole thing if no dots)
    const parts = cleaned.split(".")
    if (parts.length >= 2) {
      // Take the last two parts (e.g., "wadaie.com")
      domainName = parts.slice(-2).join(".")
    } else {
      domainName = cleaned
    }
  }
  
  // Extract discovery sources
  const discoverySources = Array.isArray(asset.discovery_source) 
    ? asset.discovery_source 
    : asset.discovery_source 
      ? [asset.discovery_source] 
      : []
  
  // Extract technologies
  const technologies = Array.isArray(asset.technologies) 
    ? asset.technologies 
    : asset.technologies 
      ? [asset.technologies] 
      : []
  
  // Extract open ports
  const openPorts = Array.isArray(asset.open_ports) 
    ? asset.open_ports 
    : asset.open_ports 
      ? [asset.open_ports] 
      : []
  
  // Extract DNS records - can be object like { A: ["1.2.3.4"] } or array
  let dnsRecords: any[] = []
  if (Array.isArray(asset.dns_records)) {
    dnsRecords = asset.dns_records
  } else if (asset.dns_records && typeof asset.dns_records === "object" && !Array.isArray(asset.dns_records)) {
    const dr = asset.dns_records as Record<string, unknown>
    dnsRecords = Object.entries(dr).flatMap(([type, values]) =>
      (Array.isArray(values) ? values : [values]).map((v) => ({ type, value: v }))
    )
  } else if (asset.dns_records) {
    dnsRecords = [asset.dns_records]
  }

  // Extract tags
  const primaryTag = typeof asset.tag === "string" ? asset.tag : ""
  const tags = Array.isArray(asset.tags)
    ? asset.tags.filter((t: unknown): t is string => typeof t === "string")
    : primaryTag
      ? [primaryTag]
      : []
  const tagDetails = Array.isArray(asset.tag_details) ? asset.tag_details : listTagDetails(tags)
  const enrichmentActivityTags =
    asset.enrichment_activity_tags && typeof asset.enrichment_activity_tags === "object"
      ? asset.enrichment_activity_tags
      : null
  const enrichmentActivityTagDetails = Array.isArray(asset.enrichment_activity_tag_details)
    ? asset.enrichment_activity_tag_details
    : recordTagDetails(enrichmentActivityTags)
  const enrichmentCategoryTags = Array.isArray(asset.enrichment_category_tags)
    ? asset.enrichment_category_tags.filter((t: unknown): t is string => typeof t === "string")
    : []
  const enrichmentCategoryTagDetails = Array.isArray(asset.enrichment_category_tag_details)
    ? asset.enrichment_category_tag_details
    : listTagDetails(enrichmentCategoryTags)
  const webHostingScan =
    asset.web_hosting_scan && typeof asset.web_hosting_scan === "object"
      ? asset.web_hosting_scan
      : null
  const completeDnsRecord = asset.completeDnsRecord ?? asset.complete_dns_record ?? null

  // Format dates
  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr || dateStr === null) return ""
    if (typeof dateStr === "string" && dateStr.includes("T")) {
      return dateStr.split("T")[0]
    }
    return typeof dateStr === "string" ? dateStr : ""
  }
  
  const firstSeenFormatted = formatDate(asset.first_seen)
  const lastSeenFormatted = formatDate(asset.last_seen)

  const registrarOrg = asset.registrar_org || asset.organization?.registrar || asset.domain?.registrar || ""
  const isp = (asset as any).isp || (asset as any).isp_name || ""
  const asn = (asset as any).asn_number?.toString() || (asset as any).asn?.toString() || ""
  const asnOwner = (asset as any).asn_owner || (asset as any).asn_org || ""
  const hostingInfo = (asset as any).hosting_info || (asset as any).hosting_provider || (asset as any).hostingProvider || ""
  const numericOrgId = getNumericOrganizationId(asset)
  const easmAssetScore =
    asset.easm_asset_score != null && asset.easm_asset_score !== ""
      ? Number(asset.easm_asset_score)
      : null
  return {
    ...baseRow,
    name: asset.hostname || "",
    orgId: numericOrgId != null ? String(numericOrgId) : (asset.org_id != null ? String(asset.org_id) : ""),
    organizationId: numericOrgId,
    domain: domainName,
    resolvedIp: asset.resolved_ip || "",
    ip: asset.resolved_ip || "",
    registrarOrg: registrarOrg || "",
    isp: isp || "",
    asn: asn || "",
    asnOwner: asnOwner || "",
    hostingInfo: hostingInfo || "",
    isResolvable: asset.is_resolvable !== null && asset.is_resolvable !== undefined ? (asset.is_resolvable ? "Yes" : "No") : "",
    httpStatus: asset.http_status?.toString() || "",
    discoverySource: discoverySources.length > 0 ? discoverySources.join(", ") : "",
    discoverySources: discoverySources,
    technologies: technologies,
    openPorts: openPorts,
    dnsRecords: dnsRecords,
    certificateId: asset.certificate_id?.toString() || "",
    easmAssetScore: easmAssetScore != null && !Number.isNaN(easmAssetScore) ? easmAssetScore : null,
    domainId: asset.domain_id?.toString() || "",
    csDomainId: asset.cs_domain_id?.toString() || "",
    status: asset.status || "",
    tags,
    tag: primaryTag,
    tagName: asset.tag_name || (primaryTag ? formatEnrichmentTagName(primaryTag) : ""),
    tagType: asset.tag_type || "",
    tagDetails,
    enrichmentActivityTags,
    enrichmentActivityTagDetails,
    enrichmentCategoryTags,
    enrichmentCategoryTagDetails,
    webHostingScan,
    completeDnsRecord,
    firstSeen: firstSeenFormatted || asset.first_seen || "",
    lastSeen: lastSeenFormatted || asset.last_seen || "",
    detail: {
      ...baseRow.detail,
      tags,
      metadata: [
        { label: "Hostname", value: asset.hostname || "" },
        { label: "Domain", value: domainName || "-" },
        { label: "Resolved IP", value: asset.resolved_ip || "-" },
        ...(primaryTag
          ? [{ label: "Primary Tag", value: asset.tag_name || formatEnrichmentTagName(primaryTag) }]
          : []),
        ...(easmAssetScore != null && !Number.isNaN(easmAssetScore)
          ? [{ label: "EASM Score", value: String(easmAssetScore) }]
          : []),
        { label: "Is Resolvable", value: asset.is_resolvable !== null && asset.is_resolvable !== undefined ? (asset.is_resolvable ? "Yes" : "No") : "Unknown" },
        { label: "HTTP Status", value: asset.http_status?.toString() || "-" },
        { label: "Status", value: asset.status || "-" },
        { label: "First Seen", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Open Ports", items: openPorts.map((p: any) => p.port?.toString() || p.service_name || p.service || JSON.stringify(p)) || [] },
        { label: "Technologies", items: technologies.map((t: any) => t.name || t.technology_name || t || JSON.stringify(t)) || [] },
        { label: "Discovery Sources", items: discoverySources },
      ],
      timeline: [
        { label: "Discovered", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
    },
  }
}

function transformIp(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract hostname - can be string or object
  const hostname = typeof asset.hostname_id === "string"
    ? asset.hostname_id
    : (asset.hostname as any)?.hostname || asset.hostname || ""

  // Normalize null/undefined to empty array
  const openPorts = Array.isArray(asset.open_ports)
    ? asset.open_ports
    : asset.open_ports != null
      ? [asset.open_ports]
      : []

  const technologies = Array.isArray(asset.technologies)
    ? asset.technologies
    : asset.technologies != null
      ? [asset.technologies]
      : []

  const hostnames = Array.isArray(asset.hostnames)
    ? asset.hostnames
    : asset.hostnames != null
      ? [asset.hostnames]
      : hostname
        ? [hostname]
        : []

  // From completeWhoIsResponse when present
  const whois = (asset as any).completeWhoIsResponse
  const whoisLocation = whois?.location
  const whoisAsn = whois?.network?.asn
  const city = whoisLocation?.city ?? (asset as any).city ?? ""
  const asnName = whoisAsn?.asn_name ?? (asset as any).asn_name ?? ""
  const countryName = whoisLocation?.country_name ?? ""

  return {
    ...baseRow,
    name: asset.ip_address ?? asset.ip ?? "",
    orgId: (getNumericOrganizationId(asset) ?? asset.org_id) != null ? String(getNumericOrganizationId(asset) ?? asset.org_id) : "",
    organizationId: getNumericOrganizationId(asset),
    hostname: hostname ?? "",
    asn: (asset.asn_number != null ? String(asset.asn_number) : asset.asn != null ? String(asset.asn) : "") ?? "",
    asnOrg: asset.asn_org ?? "",
    asnName: asnName ?? "",
    country: asset.country ?? whoisLocation?.country_code2 ?? "",
    countryName: countryName || undefined,
    region: asset.region ?? whoisLocation?.state_prov ?? "",
    city: city ?? "",
    cloudProvider: asset.cloud_provider ?? (asset as any).provider ?? "",
    ispName: asset.isp_name ?? "",
    ptrRecord: asset.ptr_record != null ? String(asset.ptr_record) : "",
    openPorts,
    technologies,
    hostnames,
    csDomainId: asset.cs_domain_id != null ? String(asset.cs_domain_id) : "",
    exposure: asset.is_public === true ? "Public" : "Private",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "IP Address", value: asset.ip_address ?? asset.ip ?? "" },
        { label: "Hostname", value: hostname || "-" },
        { label: "ASN", value: (asset.asn_number != null ? String(asset.asn_number) : asset.asn ?? "") || "-" },
        { label: "ASN Org", value: asset.asn_org || "-" },
        { label: "ASN Name", value: asnName || "-" },
        { label: "Country", value: asset.country || whoisLocation?.country_code2 || "-" },
        { label: "Region", value: asset.region || whoisLocation?.state_prov || "-" },
        { label: "City", value: city || "-" },
        { label: "Cloud Provider", value: asset.cloud_provider || (asset as any).provider || "-" },
        { label: "ISP", value: asset.isp_name || "-" },
        { label: "PTR Record", value: asset.ptr_record != null ? String(asset.ptr_record) : "-" },
      ],
      riskIndicators: asset.is_public === true ? ["Public exposure"] : [],
      relationships: [
        { label: "Hostnames", items: hostnames.map((h: any) => (typeof h === "string" ? h : h.hostname || h.hostname_id || "")) },
        { label: "Open Ports", items: openPorts.map((p: any) => p.port != null ? String(p.port) : p.service_name || p.service || "") },
        { label: "Technologies", items: technologies.map((t: any) => (typeof t === "string" ? t : t.name || t.technology_name || "")) },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen ? (typeof asset.first_seen === "string" ? asset.first_seen.split("T")[0] : "") : "-" },
        { label: "Last Seen", value: asset.last_seen ? (typeof asset.last_seen === "string" ? asset.last_seen.split("T")[0] : "") : "-" },
      ],
    },
  }
}

function transformOpenPort(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Handle first_seen and last_seen (can be objects or strings)
  const firstSeen = typeof asset.first_seen === "string" 
    ? asset.first_seen 
    : asset.first_seen && typeof asset.first_seen === "object" && asset.first_seen !== null
      ? (asset.first_seen as any).date || (asset.first_seen as any).timestamp || (asset.first_seen as any).value || ""
      : ""
  
  const lastSeen = typeof asset.last_seen === "string"
    ? asset.last_seen
    : asset.last_seen && typeof asset.last_seen === "object" && asset.last_seen !== null
      ? (asset.last_seen as any).date || (asset.last_seen as any).timestamp || (asset.last_seen as any).value || ""
      : ""
  
  // Handle banner (can be object or string)
  const banner = typeof asset.banner === "string"
    ? asset.banner
    : asset.banner && typeof asset.banner === "object" && asset.banner !== null
      ? (asset.banner as any).text || (asset.banner as any).value || JSON.stringify(asset.banner)
      : ""
  
  // Handle product_name (can be object or string)
  const productName = typeof asset.product_name === "string"
    ? asset.product_name
    : asset.product_name && typeof asset.product_name === "object" && asset.product_name !== null
      ? (asset.product_name as any).name || (asset.product_name as any).value || JSON.stringify(asset.product_name)
      : ""
  
  // Format dates for display
  const formatDate = (dateStr: string) => {
    if (!dateStr || dateStr.trim() === "") return ""
    if (dateStr.includes("T")) {
      return dateStr.split("T")[0]
    }
    return dateStr
  }
  
  const firstSeenFormatted = formatDate(firstSeen)
  const lastSeenFormatted = formatDate(lastSeen)
  
  // Determine state - use state field or derive from is_open
  const state = asset.state || (asset.is_open ? "open" : "closed") || ""
  
  const hostDisplay = asset.hostname?.hostname || (typeof asset.hostname === "string" ? asset.hostname : "") || ""
  const ipDisplay = (asset as any).ip_address || (asset as any).resolved_ip || (asset.ip?.ip_address || asset.ip?.ip) || ""
  const assetDisplay = hostDisplay || ipDisplay || ""

  return {
    ...baseRow,
    name: asset.service_name || asset.service || asset.port?.toString() || "",
    port: asset.port?.toString() || "",
    protocol: (asset.protocol || "tcp").toUpperCase(),
    state: state,
    ipId: asset.ip_id?.toString() || "",
    orgId: getNumericOrganizationId(asset) != null ? String(getNumericOrganizationId(asset)) : (asset.org_id || ""),
    organizationId: getNumericOrganizationId(asset),
    serviceName: asset.service_name || asset.service || "",
    banner: banner,
    productName: productName,
    host: hostDisplay,
    asset: assetDisplay,
    exposure: asset.is_open ? "Exposed" : "Restricted",
    serviceTier: "Internet",
    firstSeen: firstSeenFormatted || firstSeen,
    lastSeen: lastSeenFormatted || lastSeen,
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Service Name", value: asset.service_name || asset.service || "-" },
        { label: "Port", value: asset.port?.toString() || "-" },
        { label: "Protocol", value: (asset.protocol || "tcp").toUpperCase() || "-" },
        { label: "State", value: state || "-" },
        { label: "IP ID", value: asset.ip_id?.toString() || "-" },
        { label: "Banner", value: banner || "-" },
        { label: "Product Name", value: productName || "-" },
        { label: "Host", value: asset.hostname?.hostname || asset.hostname || "-" },
        { label: "First Seen", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
      riskIndicators: state === "open" || asset.is_open ? ["Port is open"] : [],
      relationships: [
        { label: "Linked Hosts", items: asset.hostname ? [asset.hostname.hostname || asset.hostname] : [] },
      ],
      timeline: [
        { label: "Discovered", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
    },
  }
}

function transformCertificate(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  const toDateLabel = (value: unknown): string => {
    if (value == null || value === "") return ""
    if (typeof value === "string") return value.includes("T") ? value.split("T")[0] : value
    try {
      const date = new Date(value as string | number | Date)
      if (Number.isNaN(date.getTime())) return ""
      return date.toISOString().split("T")[0]
    } catch {
      return ""
    }
  }

  const asStringList = (value: unknown): string[] => {
    if (Array.isArray(value)) {
      return value.map((entry) => String(entry).trim()).filter(Boolean)
    }
    if (typeof value === "string" && value.trim()) return [value.trim()]
    return []
  }

  const subjectCn = asset.subject_cn || asset.domain_name || asset.common_name || asset.subject || ""
  const issuerCn = asset.issuer_cn || asset.issuer || asset.issuer_name || ""
  const expiryDate = asset.valid_to || asset.expiration_date
  const validFrom = asset.valid_from
  const validFromLabel = toDateLabel(validFrom)
  const validToLabel = toDateLabel(expiryDate)
  const firstSeenLabel = toDateLabel(asset.first_seen)
  const lastSeenLabel = toDateLabel(asset.last_seen)

  const associatedDomains = asStringList(asset.associated_domains)
  const associatedHostnames = asStringList(asset.associated_hostnames)
  const sanDns = asStringList(asset.san_dns)
  const discoverySources = asStringList(asset.discovery_sources)
  const allDomains = [...new Set([...associatedDomains, ...associatedHostnames, ...sanDns])]

  const isExpiredFlag =
    asset.is_expired !== null && asset.is_expired !== undefined ? Boolean(asset.is_expired) : null
  const expiryMs = expiryDate ? new Date(expiryDate).getTime() : NaN
  const daysUntilExpiry = !Number.isNaN(expiryMs)
    ? Math.floor((expiryMs - Date.now()) / (1000 * 60 * 60 * 24))
    : null
  const isExpiringSoon =
    daysUntilExpiry != null && daysUntilExpiry >= 0 && daysUntilExpiry < 30
  const computedExpired =
    isExpiredFlag === true || (daysUntilExpiry != null && daysUntilExpiry < 0)

  let status = "Unknown"
  if (computedExpired) status = "Expired"
  else if (isExpiringSoon) status = "Expiring Soon"
  else if (validToLabel || isExpiredFlag === false) status = "Valid"

  const validationType =
    typeof asset.validation_type === "string" && asset.validation_type.trim()
      ? asset.validation_type.trim().toUpperCase()
      : ""

  const normalized =
    asset.normalized_data && typeof asset.normalized_data === "object"
      ? (asset.normalized_data as Record<string, any>)
      : null

  const subjectOrg =
    (normalized?.subject?.organization as string | null | undefined)?.trim() || ""
  const subjectCountry =
    (normalized?.subject?.country as string | null | undefined)?.trim() || ""
  const issuerOrg =
    (normalized?.issuer?.organization as string | null | undefined)?.trim() || ""
  const issuerCountry =
    (normalized?.issuer?.country as string | null | undefined)?.trim() || ""
  const tlsVersion =
    (normalized?.connection_crypto?.negotiated_tls_version as string | null | undefined)?.trim() ||
    ""
  const fingerprintMd5 =
    (normalized?.fingerprints_extra?.md5 as string | null | undefined)?.trim() || ""
  const fingerprintSha1 =
    (normalized?.fingerprints_extra?.sha1 as string | null | undefined)?.trim() || ""
  const fingerprintJarm =
    (normalized?.fingerprints_extra?.jarm as string | null | undefined)?.trim() || ""
  const supportedTlsVersions = Array.isArray(normalized?.capabilities?.supported_tls_versions)
    ? (normalized!.capabilities.supported_tls_versions as unknown[])
        .map((entry) => String(entry).trim())
        .filter(Boolean)
    : []
  const subjectAltNamesFromNormalized = Array.isArray(normalized?.subject_alt_names)
    ? (normalized!.subject_alt_names as unknown[]).map((entry) => String(entry).trim()).filter(Boolean)
    : []
  const resolvedSanDns = sanDns.length > 0 ? sanDns : subjectAltNamesFromNormalized

  const riskIndicators: string[] = []
  if (computedExpired) riskIndicators.push("Certificate expired")
  else if (isExpiringSoon && daysUntilExpiry != null) {
    riskIndicators.push(`Expires in ${daysUntilExpiry} day${daysUntilExpiry === 1 ? "" : "s"}`)
  }
  if (asset.is_self_signed === true) riskIndicators.push("Self-signed certificate")
  if (validationType === "DV") riskIndicators.push("Domain validation only (DV)")

  const metadata = [
    { label: "Subject CN", value: subjectCn || "-" },
    { label: "Issuer CN", value: issuerCn || "-" },
    { label: "Valid From", value: validFromLabel || "-" },
    { label: "Valid To", value: validToLabel || "-" },
    { label: "Status", value: status },
    { label: "Validation Type", value: validationType || "-" },
    { label: "Fingerprint SHA-256", value: asset.fingerprint_sha256 || "-" },
    { label: "Serial Number", value: asset.serial_number || "-" },
    { label: "Signature Algorithm", value: asset.signature_algorithm || "-" },
    { label: "Cipher", value: asset.cipher || "-" },
    { label: "TLS Version", value: tlsVersion || "-" },
    { label: "Self Signed", value: asset.is_self_signed == null ? "-" : asset.is_self_signed ? "Yes" : "No" },
    { label: "Subject Organization", value: subjectOrg || "-" },
    { label: "Issuer Organization", value: issuerOrg || "-" },
  ]

  return {
    ...baseRow,
    name: subjectCn,
    issuer: issuerCn,
    validFrom: validFromLabel,
    validTo: validToLabel,
    expiry: validToLabel,
    firstSeen: firstSeenLabel,
    lastSeen: lastSeenLabel || baseRow.lastSeen,
    status,
    isExpired: computedExpired,
    isSelfSigned:
      asset.is_self_signed !== null && asset.is_self_signed !== undefined ? asset.is_self_signed : null,
    daysUntilExpiry,
    validationType,
    fingerprintSha256: asset.fingerprint_sha256 || "",
    fingerprintMd5,
    fingerprintSha1,
    fingerprintJarm,
    serialNumber: asset.serial_number || "",
    signatureAlgorithm: asset.signature_algorithm || "",
    cipher: asset.cipher || "",
    tlsVersion,
    supportedTlsVersions,
    subjectOrg,
    subjectCountry,
    issuerOrg,
    issuerCountry,
    associatedDomains: allDomains,
    associatedHostnames,
    sanDns: resolvedSanDns,
    discoverySources,
    normalizedData: normalized,
    csDomainId: asset.cs_domain_id?.toString() || "",
    assetId: asset.asset_id?.toString() || "",
    organizationId: getNumericOrganizationId(asset),
    detail: {
      ...baseRow.detail,
      metadata,
      riskIndicators,
      relationships: [
        { label: "Associated Domains", items: allDomains },
        { label: "Associated Hostnames", items: associatedHostnames },
        { label: "SAN DNS", items: resolvedSanDns },
        { label: "Discovery Sources", items: discoverySources },
      ],
      timeline: [
        { label: "Issued", value: validFromLabel || "-" },
        { label: "Expires", value: validToLabel || "-" },
        { label: "First Seen", value: firstSeenLabel || "-" },
        { label: "Last Seen", value: lastSeenLabel || "-" },
      ],
    },
  }
}

function transformWebsite(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract tech stack (technology_stack or tech_stack); split comma-joined strings
  const techStackRaw = asset.technology_stack ?? asset.tech_stack
  const techStack: string[] = (() => {
    const expand = (value: unknown): string[] => {
      if (typeof value === "string") {
        return value.split(",").map((part) => part.trim()).filter(Boolean)
      }
      if (value && typeof value === "object") {
        const obj = value as Record<string, unknown>
        const label =
          (typeof obj.name === "string" && obj.name.trim()) ||
          (typeof obj.technology === "string" && obj.technology.trim()) ||
          ""
        return label ? [label] : []
      }
      return []
    }
    if (Array.isArray(techStackRaw)) {
      return [...new Set(techStackRaw.flatMap(expand))]
    }
    if (techStackRaw) return expand(techStackRaw)
    return []
  })()

  // CMS/framework: cms, framework, cms_framework (string or array)
  const cmsFrameworkRaw = (asset as any).cms ?? (asset as any).framework ?? (asset as any).cms_framework
  const cmsFramework = Array.isArray(cmsFrameworkRaw)
    ? cmsFrameworkRaw
    : cmsFrameworkRaw ? [cmsFrameworkRaw] : []

  // Security headers: security_headers (object or array)
  const securityHeadersRaw = (asset as any).security_headers
  const securityHeaders = securityHeadersRaw != null ? securityHeadersRaw : []

  // Extract domain from URL if available
  let domain = ""
  if (asset.url) {
    try {
      const urlObj = new URL(asset.url)
      domain = urlObj.hostname
    } catch {
      const match = asset.url.match(/https?:\/\/([^\/]+)/)
      if (match) domain = match[1]
    }
  }

  return {
    ...baseRow,
    name: asset.url || asset.website_url || asset.domain_name || "",
    url: asset.url || asset.website_url || "",
    ipAddress: asset.ip_address || "",
    hasHttps: asset.has_https !== null && asset.has_https !== undefined ? (asset.has_https ? "Yes" : "No") : "",
    status: asset.status || "",
    techStack: techStack,
    technologyStack: techStack,
    domain: domain,
    hosting: asset.hosting_provider || asset.hostname?.hostname || (asset as any).hosting_provider || "",
    hostingProvider: asset.hosting_provider || (asset as any).hosting_provider || asset.hostname?.hostname || "",
    cmsFramework: cmsFramework,
    securityHeaders: securityHeaders,
    exposure: asset.is_public ? "Public" : "Restricted",
    assetId: asset.asset_id?.toString() || "",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Website URL", value: asset.url || asset.website_url || "" },
        { label: "Domain", value: domain || "-" },
        { label: "IP Address", value: asset.ip_address || "-" },
        { label: "HTTPS", value: asset.has_https !== null && asset.has_https !== undefined ? (asset.has_https ? "Yes" : "No") : "Unknown" },
        { label: "Status", value: asset.status || "-" },
        { label: "Hosting", value: asset.hosting_provider || "-" },
        { label: "Exposure", value: asset.is_public ? "Public" : "Restricted" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Tech Stack", items: techStack.map((t: any) => typeof t === "string" ? t : t.name || t.technology || JSON.stringify(t)) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformThirdPartyWebsite(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract domain from website_url if available
  let domain = ""
  if (asset.website_url) {
    try {
      const urlObj = new URL(asset.website_url)
      domain = urlObj.hostname
    } catch {
      // If URL parsing fails, try to extract domain from string
      const match = asset.website_url.match(/https?:\/\/([^\/]+)/)
      if (match) domain = match[1]
    }
  }
  
  // Handle first_seen and last_seen (can be objects or strings)
  const firstSeen = typeof asset.first_seen === "string" 
    ? asset.first_seen 
    : asset.first_seen && typeof asset.first_seen === "object" && asset.first_seen !== null
      ? (asset.first_seen as any).date || (asset.first_seen as any).timestamp || (asset.first_seen as any).value || ""
      : ""
  
  const lastSeen = typeof asset.last_seen === "string"
    ? asset.last_seen
    : asset.last_seen && typeof asset.last_seen === "object" && asset.last_seen !== null
      ? (asset.last_seen as any).date || (asset.last_seen as any).timestamp || (asset.last_seen as any).value || ""
      : ""
  
  // Format dates for display
  const formatDate = (dateStr: string) => {
    if (!dateStr || dateStr.trim() === "") return ""
    if (dateStr.includes("T")) {
      return dateStr.split("T")[0]
    }
    return dateStr
  }
  
  const firstSeenFormatted = formatDate(firstSeen)
  const lastSeenFormatted = formatDate(lastSeen)
  
  const numericOrgId = getNumericOrganizationId(asset)
  return {
    ...baseRow,
    name: asset.website_url || asset.url || "",
    url: asset.website_url || asset.url || "",
    orgId: numericOrgId != null ? String(numericOrgId) : (asset.org_id || ""),
    organizationId: numericOrgId,
    domain: domain,
    firstSeen: firstSeenFormatted || firstSeen,
    lastSeen: lastSeenFormatted || lastSeen,
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Website URL", value: asset.website_url || asset.url || "" },
        { label: "Domain", value: domain || "-" },
        { label: "Organization ID", value: numericOrgId != null ? String(numericOrgId) : (asset.org_id || "-") },
        { label: "First Seen", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
      riskIndicators: [],
      relationships: [],
      timeline: [
        { label: "Discovered", value: firstSeenFormatted || "-" },
        { label: "Last Seen", value: lastSeenFormatted || "-" },
      ],
    },
  }
}

function transformTechnology(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract tags
  const tags = Array.isArray(asset.tags) 
    ? asset.tags 
    : asset.tags 
      ? [asset.tags] 
      : []
  
  // Extract hostnames if available
  const hostnames = Array.isArray(asset.hostnames) 
    ? asset.hostnames 
    : asset.hostnames 
      ? [asset.hostnames] 
      : []

  // Assets/IP: hostnames and/or IP for display (hostname, ip_address, resolved_ip from API)
  const hostPart = hostnames.map((h: any) => typeof h === "string" ? h : (h.hostname || h.hostname_id || "")).filter(Boolean).join(", ")
  const ipPart = (asset as any).ip_address || (asset as any).resolved_ip || ""
  const assetsIp = [hostPart, ipPart].filter(Boolean).join(hostPart && ipPart ? " / " : "") || ""

  // Ensure we extract values properly, handling null/undefined
  const productName = asset.product_name || asset.technology_name || asset.name || ""
  const productVersion = asset.product_version || asset.version || ""
  const vendor = asset.vendor || ""
  const category = asset.category || ""
  const lastSeen = asset.last_seen || asset.updated_date || ""
  
  return {
    ...baseRow,
    name: productName,
    productName: productName,
    productVersion: productVersion,
    version: productVersion,
    vendor: vendor,
    category: category,
    assetsIp: assetsIp,
    cpe: asset.cpe || "",
    tags: tags,
    hostnames: hostnames,
    assetId: asset.asset_id?.toString() || "",
    assetType: asset.asset_type || "",
    coverage: asset.coverage || "",
    stack: category || "",
    lastSeen,
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Technology", value: asset.product_name || asset.technology_name || asset.name || "" },
        { label: "Product Name", value: asset.product_name || "-" },
        { label: "Product Version", value: asset.product_version || asset.version || "-" },
        { label: "Vendor", value: asset.vendor || "-" },
        { label: "Category", value: asset.category || "-" },
        { label: "CPE", value: asset.cpe || "-" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Linked Hosts", items: hostnames.map((h: any) => typeof h === 'string' ? h : h.hostname || JSON.stringify(h)) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: lastSeen ? lastSeen.split("T")[0] : "-" },
      ],
    },
  }
}

function transformDnsRecord(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.record_name || asset.name || "",
    recordType: asset.record_type || asset.type || "",
    type: asset.record_type || asset.type || "",
    value: asset.record_value || asset.value || "",
    ttl: asset.ttl?.toString() || "",
    priority: asset.priority?.toString() || "",
    assetId: asset.asset_id?.toString() || "",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "DNS Record", value: asset.record_name || asset.name || "" },
        { label: "Record Type", value: asset.record_type || asset.type || "" },
        { label: "Value", value: asset.record_value || asset.value || "" },
        { label: "TTL", value: asset.ttl?.toString() || "-" },
        { label: "Priority", value: asset.priority?.toString() || "-" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Linked Domains", items: asset.domain?.domain_name ? [asset.domain.domain_name] : [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformCardBin(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract issuer bank information
  const issuerBank = asset.issuer_bank
  const issuerBankName = typeof issuerBank === "object" && issuerBank !== null
    ? (issuerBank as any).name || (issuerBank as any).bank_name || ""
    : typeof issuerBank === "string" ? issuerBank : ""
  
  return {
    ...baseRow,
    name: asset.bin || asset.bin_number || "",
    binNumber: asset.bin_number || asset.bin || "",
    brand: asset.brand || "",
    cardType: asset.card_type || "",
    level: asset.level || "",
    country: asset.country || "",
    issuerBank: issuerBankName || asset.issuer || asset.bank_name || "",
    region: asset.region || asset.country || "",
    exposure: asset.is_exposed ? "Open" : "Restricted",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "BIN Number", value: asset.bin_number || asset.bin || "" },
        { label: "Brand", value: asset.brand || "-" },
        { label: "Card Type", value: asset.card_type || "-" },
        { label: "Level", value: asset.level || "-" },
        { label: "Country", value: asset.country || "-" },
        { label: "Issuer Bank", value: issuerBankName || asset.issuer || asset.bank_name || "-" },
      ],
      riskIndicators: asset.is_exposed ? ["BIN exposure detected"] : [],
      relationships: [
        { label: "Linked Domains", items: [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformExecutive(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract position information
  const position = asset.position
  const positionTitle = typeof position === "object" && position !== null
    ? (position as any).title || (position as any).name || (position as any).position || ""
    : typeof position === "string" ? position : ""
  
  // Extract social media profiles
  const socialMediaProfiles = asset.social_media_profiles
  let socialProfilesCount = 0
  let socialProfilesList: string[] = []
  
  if (socialMediaProfiles && typeof socialMediaProfiles === "object") {
    if (Array.isArray(socialMediaProfiles)) {
      socialProfilesList = socialMediaProfiles.map((p: any) => 
        typeof p === "string" ? p : (p.platform || p.name || p.url || String(p))
      )
      socialProfilesCount = socialProfilesList.length
    } else {
      // If it's an object, count keys or extract values
      const keys = Object.keys(socialMediaProfiles)
      socialProfilesCount = keys.length
      socialProfilesList = keys.map(key => {
        const value = (socialMediaProfiles as any)[key]
        return typeof value === "string" ? value : key
      })
    }
  }
  
  const currentlyWorking = asset.currently_working !== undefined 
    ? (asset.currently_working === true ? "Yes" : "No")
    : ""
  
  return {
    ...baseRow,
    name: asset.executive_name || asset.name || "",
    position: positionTitle || asset.role || asset.job_title || "",
    currentlyWorking: currentlyWorking,
    socialMediaProfiles: socialProfilesCount > 0 ? `${socialProfilesCount} profile${socialProfilesCount !== 1 ? 's' : ''}` : "",
    role: asset.role || asset.job_title || "",
    platform: asset.platform || asset.social_platform || "",
    assetType: "Executive Profile",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Executive Name", value: asset.executive_name || asset.name || "" },
        { label: "Position", value: positionTitle || asset.role || asset.job_title || "-" },
        { label: "Currently Working", value: currentlyWorking || "-" },
        { label: "Social Media Profiles", value: socialProfilesCount > 0 ? `${socialProfilesCount} profile${socialProfilesCount !== 1 ? 's' : ''}` : "-" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Social Media", items: socialProfilesList.length > 0 ? socialProfilesList : (asset.social_profiles?.map((p: any) => p.platform || p) || []) },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformSocialMedia(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Extract profile URL or name
  const profileUrl = asset.profile_url || asset.url || ""
  const profileName = asset.profile_name || asset.username || asset.account_name || ""
  const name = profileUrl || profileName || ""
  
  // Format last_seen date
  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr || dateStr === null) return ""
    if (typeof dateStr === "string" && dateStr.includes("T")) {
      return dateStr.split("T")[0]
    }
    return typeof dateStr === "string" ? dateStr : ""
  }
  
  const lastSeen = formatDate(asset.last_seen)
  
  return {
    ...baseRow,
    name: name,
    profileUrl: profileUrl,
    platform: asset.platform || asset.social_platform || "",
    firstName: asset.first_name || "",
    lastSeen: lastSeen,
    verification: asset.is_verified ? "Verified" : "Unverified",
    impersonationRisk: asset.impersonation_risk || "Low",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Profile URL", value: profileUrl || "-" },
        { label: "Profile Name", value: profileName || "-" },
        { label: "Platform", value: asset.platform || asset.social_platform || "-" },
        { label: "First Name", value: asset.first_name || "-" },
        { label: "Verification", value: asset.is_verified ? "Verified" : "Unverified" },
        { label: "Last Seen", value: lastSeen || "-" },
      ],
      riskIndicators: asset.impersonation_risk === "High" ? ["Impersonation risk"] : [],
      relationships: [
        { label: "Executives", items: asset.executives?.map((e: any) => e.executive_name || e) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: lastSeen || "-" },
      ],
    },
  }
}

