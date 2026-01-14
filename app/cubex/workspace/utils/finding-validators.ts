// Validation functions for finding inputs

export const isValidDomain = (domain: string): boolean => {
  if (!domain || !domain.trim()) return false
  
  // Basic domain validation: must contain at least one dot, valid characters
  const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/
  return domainPattern.test(domain.trim())
}

export const isValidUrl = (url: string): boolean => {
  if (!url || !url.trim()) return false
  
  try {
    const urlObj = new URL(url.trim())
    // Check for valid protocol (http or https)
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
  } catch {
    // If URL parsing fails, it's invalid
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
