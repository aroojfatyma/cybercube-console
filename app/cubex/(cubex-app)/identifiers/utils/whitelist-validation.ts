import type { WhitelistCategory } from "../types/whitelist"

const MAX_VALUE_LENGTH = 500

const DOMAIN_PATTERN =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i

const PACKAGE_ID_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i

function isLikelyUrl(value: string): boolean {
  return /^https?:\/\//i.test(value)
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

export function validateWhitelistValue(
  value: string,
  category: WhitelistCategory,
): { valid: boolean; error?: string } {
  const trimmed = value.trim()
  if (!trimmed) {
    return { valid: false, error: "Enter a whitelisted value." }
  }
  if (trimmed.length > MAX_VALUE_LENGTH) {
    return { valid: false, error: `Value must be at most ${MAX_VALUE_LENGTH} characters.` }
  }

  switch (category) {
    case "Domains": {
      const host = trimmed.replace(/^https?:\/\//i, "").split("/")[0]?.replace(/^www\./i, "")
      if (!host || !DOMAIN_PATTERN.test(host)) {
        return { valid: false, error: "Enter a valid domain (e.g. company.com)." }
      }
      return { valid: true }
    }
    case "Social Media": {
      if (trimmed.startsWith("@")) {
        return trimmed.length > 1 ? { valid: true } : { valid: false, error: "Enter a handle after @." }
      }
      if (isLikelyUrl(value) && !isValidUrl(trimmed)) {
        return { valid: false, error: "Enter a valid URL or handle (e.g. @officialaccount)." }
      }
      return { valid: true }
    }
    case "Leaks": {
      if (/^\d{6,}$/.test(trimmed)) return { valid: true }
      const host = trimmed.replace(/^https?:\/\//i, "").split("/")[0]?.replace(/^www\./i, "")
      if (host && DOMAIN_PATTERN.test(host)) return { valid: true }
      return { valid: false, error: "Enter a valid domain or bin number (6+ digits)." }
    }
    case "Rogue Apps": {
      if (!PACKAGE_ID_PATTERN.test(trimmed)) {
        return { valid: false, error: "Enter a valid package ID (e.g. com.brand.official.app)." }
      }
      return { valid: true }
    }
    default: {
      if (isLikelyUrl(trimmed) && !isValidUrl(trimmed)) {
        return { valid: false, error: "Enter a valid URL." }
      }
      return { valid: true }
    }
  }
}
