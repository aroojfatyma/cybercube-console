export type CubeSightReportLanguage = "English" | "Arabic"

export type CubeSightBackendReportRequest = {
  organizationId: number
  period?: string
  language?: "en" | "ar"
  format?: "pdf"
}

export function mapCubeSightReportLanguageToApi(language: CubeSightReportLanguage): "en" | "ar" {
  return language === "Arabic" ? "ar" : "en"
}

export const TECHNOLOGY_WATCH_PERIOD_LABEL = "Current Snapshot"

/** Period label is always English; report language controls PDF content only. */
export function technologyWatchPeriodLabel(): string {
  return TECHNOLOGY_WATCH_PERIOD_LABEL
}

/** Backend builds report tables from cs_* data when organizationId is provided. */
export function buildCubeSightBackendReportRequest(options: {
  organizationId: number
  period: string
  language: CubeSightReportLanguage
  format?: "pdf"
}): CubeSightBackendReportRequest {
  const { organizationId, period, language, format } = options
  return {
    organizationId,
    period,
    language: mapCubeSightReportLanguageToApi(language),
    ...(format ? { format } : {}),
  }
}

export function buildAssetsInventoryReportRequest(options: {
  organizationId: number
  period: string
  language: CubeSightReportLanguage
  format?: "pdf"
}): CubeSightBackendReportRequest {
  return buildCubeSightBackendReportRequest(options)
}

export function buildTechnologyWatchReportRequest(options: {
  organizationId: number
  language: CubeSightReportLanguage
  format?: "pdf"
}): CubeSightBackendReportRequest {
  return buildCubeSightBackendReportRequest({
    organizationId: options.organizationId,
    period: technologyWatchPeriodLabel(),
    language: options.language,
    format: options.format,
  })
}
