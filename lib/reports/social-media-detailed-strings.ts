export type SocialMediaDetailedLocaleStrings = {
  docTitle: string
  coverTitleLine1: string
  coverTitleLine2: string
  coverSubtitle: string
  generatedFor: string
  overviewTitle: string
  overviewSubtitle: string
  primaryKpis: string
  platformDistribution: string
  incidentTypeDistribution: string
  incidentSeverity: string
  brandImpersonation: string
  fakeSocialMediaAds: string
  page2Title: string
  page2Subtitle: string
  colDate: string
  colSubject: string
  colSource: string
  colSeverity: string
  colStatus: string
  kpiTotal: string
  kpiInProgress: string
  kpiAwaiting: string
  kpiTakedown: string
  footerConfidential: string
  footerPage: (current: number, total: number) => string
  footerBrand: string
  sevCritical: string
  sevHigh: string
  sevMedium: string
  sevLow: string
}

export function getSocialMediaDetailedStrings(
  locale: "en" | "ar",
): SocialMediaDetailedLocaleStrings {
  if (locale === "ar") {
    return {
      docTitle: "التقرير التفصيلي لوسائل التواصل الاجتماعي",
      coverTitleLine1: "التقرير التفصيلي لوسائل التواصل الاجتماعي",
      coverTitleLine2: "",
      coverSubtitle: "رؤى تفصيلية حول تهديدات انتحال العلامة والإعلانات الوهمية",
      generatedFor: "تم الإنشاء لـ:",
      overviewTitle: "لوحة النظرة العامة",
      overviewSubtitle: "مقاييس وسائل التواصل",
      primaryKpis: "المؤشرات الرئيسية",
      platformDistribution: "توزيع المنصات",
      incidentTypeDistribution: "توزيع نوع الحوادث",
      incidentSeverity: "خطورة الحوادث",
      brandImpersonation: "انتحال العلامة التجارية",
      fakeSocialMediaAds: "إعلانات وسائل التواصل الوهمية",
      page2Title: "حوادث وسائل التواصل",
      page2Subtitle: "سجل تفصيلي",
      colDate: "التاريخ",
      colSubject: "الموضوع (الرابط)",
      colSource: "المصدر",
      colSeverity: "الخطورة",
      colStatus: "الحالة",
      kpiTotal: "إجمالي الحوادث",
      kpiInProgress: "قيد التنفيذ",
      kpiAwaiting: "بانتظار الملاحظات",
      kpiTakedown: "اكتمال الإزالة",
      footerConfidential: "سري",
      footerPage: (c, t) => `صفحة ${c} من ${t}`,
      footerBrand: "CyberCube",
      sevCritical: "حرج",
      sevHigh: "مرتفع",
      sevMedium: "متوسط",
      sevLow: "منخفض",
    }
  }

  return {
    docTitle: "Detailed Social Media Report",
    coverTitleLine1: "Detailed Social",
    coverTitleLine2: "Media Report",
    coverSubtitle: "Detailed insights into brand impersonation and fake social ad threats",
    generatedFor: "Generated for:",
    overviewTitle: "Overview Dashboard",
    overviewSubtitle: "Social media metrics",
    primaryKpis: "Primary KPIs",
    platformDistribution: "Platform distribution",
    incidentTypeDistribution: "Incident type distribution",
    incidentSeverity: "Incident severity",
    brandImpersonation: "Brand impersonation",
    fakeSocialMediaAds: "Fake social media ads",
    page2Title: "Social media incidents",
    page2Subtitle: "Detailed log",
    colDate: "Date",
    colSubject: "Subject (URL)",
    colSource: "Source",
    colSeverity: "Severity",
    colStatus: "Status",
    kpiTotal: "Total incidents",
    kpiInProgress: "In progress",
    kpiAwaiting: "Awaiting feedback",
    kpiTakedown: "Takedown completed",
    footerConfidential: "Confidential",
    footerPage: (c, t) => `Page ${c} of ${t}`,
    footerBrand: "CyberCube",
    sevCritical: "Critical",
    sevHigh: "High",
    sevMedium: "Medium",
    sevLow: "Low",
  }
}
