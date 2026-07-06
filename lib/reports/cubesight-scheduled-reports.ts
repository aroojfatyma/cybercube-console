import type { ScheduledReport } from "@/lib/reports/scheduled-report-helpers"

export const CUBESIGHT_SCHEDULE_SUBJECT = "CubeSight Scheduled Report"

export const CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE = "technology_watch_report"

/** Backend scheduled-reports enum includes CubeSight report types. */
export const CUBESIGHT_SCHEDULE_SUPPORTED_API_TYPES = new Set([
  "easm_executive_summary",
  "assets_inventory",
  CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE,
])

export type CubeSightScheduleReportType =
  | "executive-summary"
  | "assets-inventory"
  | "technology-watch-report"

export type CubeSightReportType = CubeSightScheduleReportType

const CUBESIGHT_API_REPORT_TYPES = new Set([
  "easm_executive_summary",
  "assets_inventory",
  CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE,
])

export const CUBESIGHT_REPORT_TYPE_LABELS: Record<CubeSightReportType, string> = {
  "executive-summary": "Executive Summary (EASM)",
  "assets-inventory": "Assets Inventory Report",
  "technology-watch-report": "Technology Watch Report",
}

export function mapCubeSightUiReportTypeToApi(value: CubeSightScheduleReportType): string {
  if (value === "assets-inventory") return "assets_inventory"
  if (value === "technology-watch-report") return CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE
  return "easm_executive_summary"
}

export function isCubeSightScheduleReportTypeSupported(value: CubeSightScheduleReportType): boolean {
  return CUBESIGHT_SCHEDULE_SUPPORTED_API_TYPES.has(mapCubeSightUiReportTypeToApi(value))
}

export function mapCubeSightApiReportTypeToUi(value?: string): CubeSightScheduleReportType {
  if (value === "assets_inventory") return "assets-inventory"
  if (value === CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE) return "technology-watch-report"
  return "executive-summary"
}

export function formatCubeSightScheduledReportTypeLabel(value?: string): string {
  if (value === "assets_inventory") return CUBESIGHT_REPORT_TYPE_LABELS["assets-inventory"]
  if (value === "easm_executive_summary") return CUBESIGHT_REPORT_TYPE_LABELS["executive-summary"]
  if (value === CUBESIGHT_TECHNOLOGY_WATCH_REPORT_API_TYPE) {
    return CUBESIGHT_REPORT_TYPE_LABELS["technology-watch-report"]
  }
  return CUBESIGHT_REPORT_TYPE_LABELS["executive-summary"]
}

export function isCubeSightScheduledReport(schedule: ScheduledReport): boolean {
  const config = schedule.reportConfiguration ?? {}
  if (config.platform === "cubesight") return true
  const reportType = schedule.reportType ?? config.reportType
  return typeof reportType === "string" && CUBESIGHT_API_REPORT_TYPES.has(reportType)
}

export function filterCubeSightScheduledReports(schedules: ScheduledReport[]): ScheduledReport[] {
  return schedules.filter(isCubeSightScheduledReport)
}

export function cubeSightReportIncludedSectionLabel(reportType: CubeSightReportType): string {
  if (reportType === "assets-inventory") {
    return "Attack surface asset inventory for the selected organization."
  }
  if (reportType === "technology-watch-report") {
    return "Technology overview and detected technologies inventory from cs_technologies."
  }
  return "EASM dashboard summary with AI insights."
}

export function cubeSightScheduleSectionId(reportType: CubeSightScheduleReportType): string {
  if (reportType === "assets-inventory") return "assetsInventory"
  if (reportType === "technology-watch-report") return "technologyWatch"
  return "easm"
}
