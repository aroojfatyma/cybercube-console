/**
 * Puppeteer PDF footer (Chromium prints this on every physical page of the body PDF).
 * Uses built-in pageNumber / totalPages — applied only after a cover-only PDF is merged,
 * so numbering matches content pages (overview = page 1).
 * Typography aligned with report HTML: Century Gothic (EN), Cairo (AR).
 */

export function buildSocialMediaPdfFooterTemplate(locale: "en" | "ar"): string {
  const conf = locale === "ar" ? "سري" : "Confidential"
  const brand = "CyberCube"
  const font =
    locale === "ar"
      ? "'Cairo','Segoe UI',Tahoma,sans-serif"
      : '"Century Gothic",CenturyGothic,AppleGothic,sans-serif'
  const baseStyle = `width:100%;font-size:11px;line-height:1.35;padding:8px 11mm 6px;border-top:2px solid #362766;display:flex;justify-content:space-between;align-items:center;color:#6B7280;font-family:${font};box-sizing:border-box;`
  const brandStyle = "font-weight:700;font-size:14px;color:#160f39;"

  if (locale === "ar") {
    return `<div dir="rtl" style="${baseStyle}">
<span style="${brandStyle}">${brand}</span>
<span>صفحة <span class="pageNumber"></span> من <span class="totalPages"></span></span>
<span>${conf}</span>
</div>`
  }

  return `<div style="${baseStyle}">
<span>${conf}</span>
<span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
<span style="${brandStyle}">${brand}</span>
</div>`
}
