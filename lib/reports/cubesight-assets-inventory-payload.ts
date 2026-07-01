export type CubeSightReportLanguage = "English" | "Arabic"

export type AssetsInventoryReportRequest = {
  organizationId: number
  period?: string
  language?: "en" | "ar"
  format?: "pdf"
}

export function mapCubeSightReportLanguageToApi(language: CubeSightReportLanguage): "en" | "ar" {
  return language === "Arabic" ? "ar" : "en"
}

/** Backend builds inventory tables from cs_* data when organizationId is provided. */
export function buildAssetsInventoryReportRequest(options: {
  organizationId: number
  period: string
  language: CubeSightReportLanguage
  format?: "pdf"
}): AssetsInventoryReportRequest {
  const { organizationId, period, language, format } = options
  return {
    organizationId,
    period,
    language: mapCubeSightReportLanguageToApi(language),
    ...(format ? { format } : {}),
  }
}
