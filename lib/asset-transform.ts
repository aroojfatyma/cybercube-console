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
  org_id?: string
  [key: string]: any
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
      case "thirdPartyWebsites":
        return transformWebsite(asset, baseRow)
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
  
  return "Low"
}

function transformDomain(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  const expiryDate = asset.expiration_date ? new Date(asset.expiration_date) : null
  const isExpired = expiryDate ? expiryDate < new Date() : false
  const expiryStatus = isExpired ? "Expired" : expiryDate ? "Active" : "Unknown"
  
  // Map domain_status to display status
  const displayStatus = asset.domain_status === "active" ? "Active" : 
                       asset.domain_status === "expired" ? "Expired" :
                       asset.domain_status || baseRow.status

  return {
    ...baseRow,
    name: asset.domain_name || asset.domain || "",
    status: displayStatus,
    registrar: asset.registrar || "",
    dnsProvider: asset.nameservers?.[0] || "",
    tld: asset.domain_name?.split(".").pop() || "",
    expiryStatus: expiryStatus,
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Domain", value: asset.domain_name || "" },
        { label: "Registrar", value: asset.registrar || "-" },
        { label: "DNS Provider", value: asset.nameservers?.[0] || "-" },
        { label: "Expiry Status", value: expiryStatus },
        { label: "Domain Status", value: displayStatus },
      ],
      riskIndicators: isExpired || asset.domain_status === "expired" ? ["Domain expired"] : [],
      relationships: [
        { label: "Subdomains", items: asset.subdomains?.map((s: any) => s.hostname || s) || [] },
        { label: "Linked IPs", items: asset.associated_ips || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
        ...(expiryDate ? [{ label: "Expiration", value: expiryDate.toISOString().split("T")[0] }] : []),
      ],
    },
  }
}

function transformHostname(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.hostname || "",
    domain: asset.domain?.domain_name || asset.domain_name || "",
    ip: asset.resolved_ip || "",
    environment: "Production",
    ownerTeam: "IT Ops",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Host", value: asset.hostname || "" },
        { label: "Domain", value: asset.domain?.domain_name || "" },
        { label: "IP", value: asset.resolved_ip || "-" },
      ],
      riskIndicators: asset.is_resolvable === false ? ["Not resolvable"] : [],
      relationships: [
        { label: "Services", items: asset.open_ports?.map((p: any) => p.port?.toString() || p) || [] },
        { label: "Technologies", items: asset.technologies?.map((t: any) => t.name || t) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformIp(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.ip_address || asset.ip || "",
    asn: asset.asn || "",
    provider: asset.cloud_provider || asset.provider || "Unknown",
    country: asset.country || "",
    exposure: asset.is_public ? "Public" : "Private",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "IP", value: asset.ip_address || asset.ip || "" },
        { label: "ASN", value: asset.asn || "-" },
        { label: "Provider", value: asset.cloud_provider || asset.provider || "-" },
      ],
      riskIndicators: asset.is_public ? ["Public exposure"] : [],
      relationships: [
        { label: "Linked Hosts", items: asset.hostnames?.map((h: any) => h.hostname || h) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformOpenPort(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.service_name || asset.service || asset.port?.toString() || "",
    port: asset.port?.toString() || "",
    protocol: asset.protocol || "TCP",
    host: asset.hostname?.hostname || asset.hostname || "",
    exposure: asset.is_open ? "Exposed" : "Restricted",
    serviceTier: "Internet",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Service", value: asset.service_name || asset.service || "" },
        { label: "Port", value: asset.port?.toString() || "" },
        { label: "Host", value: asset.hostname?.hostname || asset.hostname || "-" },
      ],
      riskIndicators: asset.is_open ? ["Port is open"] : [],
      relationships: [
        { label: "Linked Hosts", items: asset.hostname ? [asset.hostname.hostname || asset.hostname] : [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformCertificate(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  // Use correct field names from cs-certificate entity, but keep original structure
  const subjectCn = asset.subject_cn || asset.domain_name || asset.common_name || asset.subject || ""
  const issuerCn = asset.issuer_cn || asset.issuer || asset.issuer_name || ""
  const expiryDate = asset.valid_to || asset.expiration_date
  const isExpiringSoon = expiryDate && new Date(expiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  
  return {
    ...baseRow,
    name: subjectCn,
    issuer: issuerCn,
    expiry: expiryDate ? (typeof expiryDate === 'string' ? expiryDate.split("T")[0] : new Date(expiryDate).toISOString().split("T")[0]) : "",
    status: expiryDate && new Date(expiryDate) > new Date() ? "Valid" : "Expired",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Certificate", value: subjectCn || "" },
        { label: "Issuer", value: issuerCn || "-" },
        { label: "Expiry", value: expiryDate ? (typeof expiryDate === 'string' ? expiryDate.split("T")[0] : new Date(expiryDate).toISOString().split("T")[0]) : "-" },
      ],
      riskIndicators: isExpiringSoon ? ["Expiry in 30 days"] : [],
      relationships: [
        { label: "Domains", items: asset.associated_domains || asset.san_dns || asset.domains?.map((d: any) => d.domain_name || d) || [] },
      ],
      timeline: [
        { label: "Issued", value: asset.valid_from ? (typeof asset.valid_from === 'string' ? asset.valid_from.split("T")[0] : new Date(asset.valid_from).toISOString().split("T")[0]) : "-" },
        { label: "Last Seen", value: asset.last_seen ? (typeof asset.last_seen === 'string' ? asset.last_seen.split("T")[0] : new Date(asset.last_seen).toISOString().split("T")[0]) : "-" },
      ],
    },
  }
}

function transformWebsite(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.url || asset.website_url || asset.domain_name || "",
    hosting: asset.hosting_provider || asset.hostname?.hostname || "",
    exposure: asset.is_public ? "Public" : "Restricted",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Web Asset", value: asset.url || asset.website_url || "" },
        { label: "Hosting", value: asset.hosting_provider || "-" },
        { label: "Exposure", value: asset.is_public ? "Public" : "Restricted" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Linked Services", items: [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformTechnology(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.technology_name || asset.name || "",
    version: asset.version || "",
    coverage: asset.coverage || "Widespread",
    stack: asset.category || "Backend",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Technology", value: asset.technology_name || asset.name || "" },
        { label: "Version", value: asset.version || "-" },
        { label: "Coverage", value: asset.coverage || "Widespread" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Linked Hosts", items: asset.hostnames?.map((h: any) => h.hostname || h) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformDnsRecord(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.record_name || asset.name || "",
    type: asset.record_type || asset.type || "",
    value: asset.record_value || asset.value || "",
    ttl: asset.ttl?.toString() || "3600",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Record", value: asset.record_name || asset.name || "" },
        { label: "Type", value: asset.record_type || asset.type || "" },
        { label: "Value", value: asset.record_value || asset.value || "" },
        { label: "TTL", value: asset.ttl?.toString() || "3600" },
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
  return {
    ...baseRow,
    name: asset.bin || asset.bin_number || "",
    issuer: asset.issuer || asset.bank_name || "",
    region: asset.region || asset.country || "",
    exposure: asset.is_exposed ? "Open" : "Restricted",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "BIN", value: asset.bin || asset.bin_number || "" },
        { label: "Issuer", value: asset.issuer || asset.bank_name || "-" },
        { label: "Region", value: asset.region || asset.country || "-" },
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
  return {
    ...baseRow,
    name: asset.executive_name || asset.name || "",
    role: asset.role || asset.job_title || "",
    platform: asset.platform || asset.social_platform || "",
    assetType: "Executive Profile",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Executive", value: asset.executive_name || asset.name || "" },
        { label: "Role", value: asset.role || asset.job_title || "-" },
        { label: "Platform", value: asset.platform || asset.social_platform || "-" },
      ],
      riskIndicators: [],
      relationships: [
        { label: "Social Media", items: asset.social_profiles?.map((p: any) => p.platform || p) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

function transformSocialMedia(asset: ApiAsset, baseRow: AssetRow): AssetRow {
  return {
    ...baseRow,
    name: asset.profile_name || asset.username || asset.account_name || "",
    platform: asset.platform || asset.social_platform || "",
    verification: asset.is_verified ? "Verified" : "Unverified",
    impersonationRisk: asset.impersonation_risk || "Low",
    detail: {
      ...baseRow.detail,
      metadata: [
        { label: "Account", value: asset.profile_name || asset.username || "" },
        { label: "Platform", value: asset.platform || asset.social_platform || "-" },
        { label: "Verification", value: asset.is_verified ? "Verified" : "Unverified" },
      ],
      riskIndicators: asset.impersonation_risk === "High" ? ["Impersonation risk"] : [],
      relationships: [
        { label: "Executives", items: asset.executives?.map((e: any) => e.executive_name || e) || [] },
      ],
      timeline: [
        { label: "Discovered", value: asset.first_seen?.split("T")[0] || "-" },
        { label: "Last Seen", value: asset.last_seen?.split("T")[0] || "-" },
      ],
    },
  }
}

