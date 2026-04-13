export const REPORTED_BY_OPTIONS = ["CyberCube", "Member"] as const

export type ReportedByOption = (typeof REPORTED_BY_OPTIONS)[number]

export const DEFAULT_REPORTED_BY: ReportedByOption = "CyberCube"

export function normalizeReportedBy(value?: string | null): ReportedByOption {
  return value === "Member" || value === "Member submitted" ? "Member" : DEFAULT_REPORTED_BY
}

export function toApiReportedBy(value?: string | null): string {
  return normalizeReportedBy(value) === "Member" ? "Member submitted" : DEFAULT_REPORTED_BY
}
