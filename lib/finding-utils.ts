/**
 * Shared utility functions for workspace finding hooks
 * These functions are used across all finding hooks to ensure consistency
 */

/**
 * Safely extracts a date from an object by trying multiple field names
 * @param item - The object to extract date from
 * @param fieldNames - Array of field names to try in order
 * @returns ISO string date or null if no valid date found
 */
export const getSafeDate = (item: any, ...fieldNames: string[]): string | null => {
  for (const fieldName of fieldNames) {
    const value = item[fieldName]
    if (value) {
      try {
        const date = new Date(value)
        if (!isNaN(date.getTime()) && date.getTime() !== 0) {
          return date.toISOString()
        }
      } catch {
        continue
      }
    }
  }
  return null
}

/**
 * Formats a date string for display (YYYY-MM-DD HH:mm:ss)
 * @param dateStr - ISO date string
 * @returns Formatted date string or original string if parsing fails
 */
export const formatDate = (dateStr: string): string => {
  try {
    const date = new Date(dateStr)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const seconds = String(date.getSeconds()).padStart(2, '0')
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
  } catch {
    return dateStr
  }
}

/**
 * Normalizes status strings from API format to UI format
 * @param status - Status string from API
 * @returns Normalized status string for UI display
 */
export const normalizeStatus = (status: string): string => {
  if (!status || !status.trim()) {
    return "Monitoring"
  }
  const normalized = status.trim().toUpperCase()
  const statusMap: Record<string, string> = {
    "MONITOR": "Monitoring",
    "MONITORING": "Monitoring", // Handle MONITORING variant
    "APPROVED": "Approved",
    "DISREGARDED": "Disregarded",
    "PENDING": "Pending",
  }
  return statusMap[normalized] || "Monitoring"
}

/**
 * Normalizes severity strings from API format to UI format
 * @param severity - Severity string from API
 * @param defaultValue - Default severity if none provided (defaults to "Medium")
 * @returns Normalized severity for UI display
 */
export const normalizeSeverity = (
  severity: string | undefined,
  defaultValue: "Critical" | "High" | "Medium" | "Low" = "Medium"
): "Critical" | "High" | "Medium" | "Low" => {
  if (!severity || !severity.trim()) {
    return defaultValue
  }
  const normalized = severity.trim().toUpperCase()
  const severityMap: Record<string, "Critical" | "High" | "Medium" | "Low"> = {
    "CRITICAL": "Critical",
    "HIGH": "High",
    "MEDIUM": "Medium",
    "LOW": "Low",
  }
  return severityMap[normalized] || defaultValue
}
