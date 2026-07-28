/**
 * Utility functions for asset form data transformation
 */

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

/**
 * Convert array to comma-separated string for form display
 */
export function arrayToString(value: any): string {
  if (Array.isArray(value)) {
    return value.join(", ")
  }
  return value || ""
}

/**
 * Convert comma-separated string or array to array for API submission
 */
export function stringToArray(value: any): string[] | null {
  if (Array.isArray(value)) {
    return value.length > 0 ? value : null
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (trimmed) {
      return trimmed.split(",").map((item) => item.trim()).filter(Boolean)
    }
  }
  return null
}

/**
 * Format date string for date input (YYYY-MM-DD)
 */
export function formatDateForInput(date: string | Date | null | undefined): string {
  if (!date) return ""
  const dateStr = typeof date === "string" ? date : date.toISOString()
  return dateStr.split("T")[0]
}

/**
 * Extract organization ID from asset object
 */
export function extractOrgIdFromAsset(asset: any): string | undefined {
  return asset?.org_id || asset?.organization?.org_id || asset?.organization?.id?.toString()
}

/**
 * Array field mappings by asset type
 */
const ARRAY_FIELD_MAP: Record<AssetType, string[]> = {
  domains: ["nameservers", "associated_ips", "tags"],
  hosts: ["discovery_source", "tags"],
  ips: ["technologies", "tags"],
  portsServices: ["tags"],
  certificates: ["san_dns", "associated_domains", "associated_hostnames", "tags"],
  webAssets: ["tags"],
  thirdPartyWebsites: ["tags"],
  technologies: ["tags"],
  dns: ["tags"],
  bins: ["tags"],
  executives: ["tags"],
  social: ["tags"],
}

/**
 * Convert form data arrays to strings for display
 */
export function prepareFormDataForDisplay(data: Record<string, any>): Record<string, any> {
  const formatted = { ...data }
  
  // Convert array fields to comma-separated strings
  Object.keys(formatted).forEach((key) => {
    if (Array.isArray(formatted[key])) {
      formatted[key] = formatted[key].join(", ")
    }
  })
  
  // Format date fields
  const dateFields = ["creation_date", "expiration_date", "first_seen", "last_seen", "valid_from", "valid_to"]
  dateFields.forEach((field) => {
    if (formatted[field]) {
      formatted[field] = formatDateForInput(formatted[field])
    }
  })
  
  return formatted
}

/**
 * Convert form data strings back to arrays for API submission
 */
export function prepareFormDataForSubmission(
  data: Record<string, any>,
  assetType: AssetType
): Record<string, any> {
  const converted = { ...data }
  const arrayFields = ARRAY_FIELD_MAP[assetType] || []
  
  arrayFields.forEach((field) => {
    if (converted[field] !== undefined) {
      converted[field] = stringToArray(converted[field])
    }
  })
  
  return converted
}

/**
 * Clean update data by removing internal fields
 */
export function cleanUpdateData(data: Record<string, any>): Record<string, any> {
  const cleaned = { ...data }
  delete cleaned.id
  delete cleaned.createdAt
  delete cleaned.updatedAt
  delete cleaned.organization
  return cleaned
}

