/** Arabic UI strings for executive summary PDF when language is Arabic. */

export const TIME_RANGE_AR: Record<string, string> = {
  "Last 24 hours": "آخر 24 ساعة",
  "Last 7 days": "آخر 7 أيام",
  "Last 30 days": "آخر 30 يوماً",
  "Last 90 days": "آخر 90 يوماً",
  "Last year": "آخر سنة",
  "Custom Range": "نطاق مخصص",
}

const INCIDENT_EN_TO_AR: Record<string, string> = {
  "Social Media": "وسائل التواصل الاجتماعي",
  "Data Exposure": "تسريب البيانات",
  "Malicious Sites": "مواقع خبيثة",
  "Other Incidents": "حوادث أخرى",
  "Brand Impersonation": "انتحال علامة تجارية",
  "VVIP Impersonation": "انتحال شخصيات مهمة",
  "Google Ads": "إعلانات جوجل",
  "Social Media Ads": "إعلانات وسائل التواصل",
  "Exposed Docs": "مستندات مكشوفة",
  "Exposed Emails": "بريد إلكتروني مكشوف",
  "Exposed Repositories": "مستودعات مكشوفة",
  "Exposed Buckets": "تخزين سحابي مكشوف",
  "Exposed Pastes": "لصقات مكشوفة",
  Phishing: "تصيد احتيالي",
  "Bogus Site": "موقع مزيف",
  "Clone Site": "موقع مستنسخ",
  "Fake Survey": "استبيان مزيف",
  "Malicious Redirect": "إعادة توجيه خبيثة",
  "Fake Hiring": "توظيف مزيف",
  "Rogue Apps": "تطبيقات ضارة",
  "Lead Generation": "توليد عملاء محتملين",
  "Email Fraud": "احتيال بريدي",
}

export function incidentDistributionLabelToAr(label: string): string {
  const t = label.trim()
  return INCIDENT_EN_TO_AR[t] ?? INCIDENT_EN_TO_AR[t.replace(/\s+/g, " ")] ?? t
}

export function timeRangeToArabic(timeRangeLabel: string): string {
  return TIME_RANGE_AR[timeRangeLabel] ?? timeRangeLabel
}
