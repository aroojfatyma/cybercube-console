// Transformation functions for finding data

import { isValidDomain, isDomainWatchHostname, normalizeDomainWatchHostname } from "./finding-validators"

// Normalize URL - adds https:// if missing, but preserves http:// if explicitly provided
export const normalizeUrl = (url: string): string => {
  if (!url || !url.trim()) return url
  
  const trimmed = url.trim()
  
  // If it already has http:// or https://, return as is
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  
  // Otherwise, add https://
  return `https://${trimmed}`
}

// Extract domain from URL
export const extractDomainFromUrl = (url: string): string | null => {
  if (!url || !url.trim()) return null
  
  let domain = url.trim()
  
  // If it's a full URL, extract hostname
  if (domain.startsWith("http://") || domain.startsWith("https://")) {
    try {
      const urlObj = new URL(domain)
      domain = urlObj.hostname
    } catch {
      // If URL parsing fails, try manual extraction
      domain = domain.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].split("#")[0]
    }
  } else {
    // Remove any path/query/fragment if present
    domain = domain.split("/")[0].split("?")[0].split("#")[0]
  }
  
  // Validate the extracted domain
  if (isValidDomain(domain)) {
    return domain
  }
  
  return null
}

/** Extract hostname for Domain Watch (standard domains + urlscan wildcards like *.example.com). */
export function extractDomainWatchHostname(raw: string): string | null {
  const bare = normalizeDomainWatchHostname(raw)
  return bare && isDomainWatchHostname(bare) ? bare : null
}

/** Best-effort domain for Domain Watch PATCH (bulk tag/severity/status updates). */
export function resolveDomainWatchUpdateValue(finding: {
  domain?: string
  url?: string
}): string {
  const candidates = [finding.domain, finding.url].filter(Boolean) as string[]

  for (const candidate of candidates) {
    const extracted = extractDomainWatchHostname(candidate)
    if (extracted) return extracted
  }

  return ""
}

// Parse tags from comma-separated string to array
export const parseTags = (tags: string, maxTags: number = 50): string[] => {
  if (!tags || !tags.trim()) return []
  
  return tags
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
    .slice(0, maxTags)
}

// Extract finding ID from finding object
export const extractFindingId = (finding: any): string | null => {
  if (!finding) return null
  
  // Try findingId first, then id, then fallback
  const findingId = finding.findingId?.replace("FND-", "") || finding.id?.replace("FND-", "") || finding.id
  
  if (!findingId) return null
  
  // Validate it's a valid ID
  const isValidId = /^[a-zA-Z0-9_-]+$/.test(String(findingId))
  if (!isValidId) return null
  
  return String(findingId)
}

// Extract organization ID from finding
export const extractOrgIdFromFinding = (finding: any, fallbackOrgId?: string | null): string | null => {
  // Try to extract from finding's organization field (standardized structure: {id, name})
  const orgId = finding.organization?.id || finding.organization?.org_id || finding.organizationId || finding.org_id
  
  if (orgId) return orgId
  
  // Fallback to provided fallback
  return fallbackOrgId || null
}
