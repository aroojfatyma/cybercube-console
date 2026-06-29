export type ScheduleFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "QUARTERLY"

export type ScheduledReportConfiguration = {
  reportName?: string
  platform?: string
  sections?: string[]
  timeRange?: string
  reportType?: string
  format?: "pdf" | "pptx"
  language?: "en" | "ar"
  organizationId?: string
  organizationName?: string
  customRange?: {
    from: string
    to: string
  }
}

export type ScheduledReport = {
  id: string | number
  organizationId?: string | number
  name?: string
  reportType?: string
  reportConfiguration?: ScheduledReportConfiguration
  recipientEmails?: string[]
  frequency: ScheduleFrequency
  timezone: string
  scheduleHour: number
  scheduleMinute: number
  dayOfWeek?: number | null
  dayOfMonth?: number | null
  enabled: boolean
  nextRunAt?: string | null
  lastRunAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export function normalizeScheduledReportsList(payload: unknown): ScheduledReport[] {
  if (Array.isArray(payload)) return payload as ScheduledReport[]
  if (!payload || typeof payload !== "object") return []
  const obj = payload as Record<string, unknown>
  if (Array.isArray(obj.data)) return obj.data as ScheduledReport[]
  if (Array.isArray(obj.items)) return obj.items as ScheduledReport[]
  if (Array.isArray(obj.schedules)) return obj.schedules as ScheduledReport[]
  return []
}

export function mapUiLanguageToApi(value: string): "en" | "ar" {
  return value === "Arabic" ? "ar" : "en"
}

export function mapApiLanguageToUi(value?: string): "English" | "Arabic" {
  return value === "ar" ? "Arabic" : "English"
}

export function mapUiFormatToApi(value: string): "pdf" | "pptx" {
  return value === "PPTX Slide Deck" ? "pptx" : "pdf"
}

export function mapApiFormatToUi(value?: string): "PDF Document" | "PPTX Slide Deck" {
  return value === "pptx" ? "PPTX Slide Deck" : "PDF Document"
}

export function parseRecipients(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,\n;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  )
}

export function parseScheduleTime(value: string): { hour: number; minute: number } | null {
  const [rawHour, rawMinute] = value.split(":")
  const hour = Number(rawHour)
  const minute = Number(rawMinute)
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null
  }
  return { hour, minute }
}

export function toTimeValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

export function formatApiDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString()
}

export function isSameJsonValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function buildTimezoneOptions(scheduleTimezone: string): string[] {
  const preferred = ["Asia/Riyadh", "UTC", "Asia/Dubai", "Europe/London"]
  const fallback = ["America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Asia/Singapore"]
  const intlWithSupported = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
  const supported =
    typeof intlWithSupported.supportedValuesOf === "function"
      ? intlWithSupported.supportedValuesOf("timeZone")
      : []

  const merged = new Set<string>([...preferred, ...fallback, ...supported])
  if (scheduleTimezone) {
    merged.add(scheduleTimezone)
  }

  const remaining = Array.from(merged)
    .filter((value) => !preferred.includes(value))
    .sort((a, b) => a.localeCompare(b))
  return [...preferred.filter((value) => merged.has(value)), ...remaining]
}
