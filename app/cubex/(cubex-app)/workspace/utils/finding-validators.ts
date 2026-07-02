// Validation functions for finding inputs

export const isValidDomain = (domain: string): boolean => {
  if (!domain || !domain.trim()) return false
  
  // Basic domain validation: must contain at least one dot, valid characters
  const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/
  return domainPattern.test(domain.trim())
}

/** Hostname stored on Domain Watch findings, including urlscan wildcard patterns (*.example.com). */
export function isDomainWatchHostname(value: string): boolean {
  const host = value.trim()
  if (!host || host.includes("://") || host.includes("/")) return false
  if (isValidDomain(host)) return true
  return /^\*\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/.test(host)
}

export function normalizeDomainWatchHostname(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, "").split("/")[0]?.split("?")[0]?.split("#")[0]?.trim() ?? ""
}

export const isValidUrl = (url: string): boolean => {
  if (!url || !url.trim()) return false
  
  const trimmed = url.trim()
  
  // If it already has protocol, validate as-is
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const urlObj = new URL(trimmed)
      // Check for valid protocol
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
        return false
      }
      // Validate that hostname is a valid domain (must have TLD like .com)
      const hostname = urlObj.hostname
      if (!hostname) return false
      // Check if hostname is a valid domain format (must have at least one dot and TLD)
      const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/
      return domainPattern.test(hostname)
    } catch {
      return false
    }
  }
  
  // If no protocol, normalize and validate as URL
  // This allows both pure domains (facebook.com) and domains with paths (facebook.com/a)
  const normalized = `https://${trimmed}`
  try {
    const urlObj = new URL(normalized)
    // Check for valid protocol
    if (urlObj.protocol !== 'https:') {
      return false
    }
    // Validate that hostname is a valid domain (must have TLD like .com)
    const hostname = urlObj.hostname
    if (!hostname) return false
    // Check if hostname is a valid domain format (must have at least one dot and TLD)
    const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/
    return domainPattern.test(hostname)
  } catch {
    return false
  }
}

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email.trim())
}

export const isValidFindingId = (id: string): boolean => {
  if (!id) return false
  // Validate it's a valid ID (numeric or alphanumeric, no special chars that could cause path injection)
  return /^[a-zA-Z0-9_-]+$/.test(String(id))
}
