// Helper functions and constants

// Status mapping: UI -> API
export const statusToApiMap: Record<string, string> = {
  "Monitoring": "MONITOR",
  "Approved": "APPROVED",
  "Disregarded": "DISREGARDED",
  "Pending": "PENDING",
}

// Reverse mapping: API -> UI
export const apiToStatusMap: Record<string, string> = {
  "MONITOR": "Monitoring",
  "APPROVED": "Approved",
  "DISREGARDED": "Disregarded",
  "PENDING": "Pending",
}

// Severity mapping: UI -> API
export const severityToApiMap: Record<string, string> = {
  "Critical": "CRITICAL",
  "High": "HIGH",
  "Medium": "MEDIUM",
  "Low": "LOW",
}

// Severity badge variant mapping
export const severityMap: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
  Critical: "destructive",
  High: "default",
  Medium: "secondary",
  Low: "outline",
}

// Status options
export const statusOptions = ["Monitoring", "Approved", "Disregarded", "Pending"]

// Status variant function
export const statusVariant = (status: string) => {
  if (status === "Approved") return "default"
  if (status === "In-Review") return "secondary"
  if (status === "Monitoring") return "outline"
  return "outline"
}

// Get current date/time in ISO format
export const getCurrentISO = (): string => {
  return new Date().toISOString()
}
