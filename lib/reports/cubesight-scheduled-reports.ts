import type { ScheduledReport } from "@/lib/reports/scheduled-report-helpers"

export const CUBESIGHT_SCHEDULE_SUBJECT = "CubeSight Scheduled Report"

export type CubeSightScheduleReportType = "executive-summary" | "assets-inventory"

const CUBESIGHT_API_REPORT_TYPES = new Set(["easm_executive_summary", "assets_inventory"])

export function mapCubeSightUiReportTypeToApi(value: CubeSightScheduleReportType): string {
  return value === "assets-inventory" ? "assets_inventory" : "easm_executive_summary"
}

export function mapCubeSightApiReportTypeToUi(value?: string): CubeSightScheduleReportType {
  return value === "assets_inventory" ? "assets-inventory" : "executive-summary"
}

export function formatCubeSightScheduledReportTypeLabel(value?: string): string {
  if (value === "assets_inventory") return "Assets Inventory Report"
  if (value === "easm_executive_summary") return "Executive Summary (EASM)"
  return "Executive Summary (EASM)"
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
