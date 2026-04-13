/**
 * Detailed Social Media Report — only Brand Impersonation + Fake Social Media Ads (incl. Google/social ad types).
 */

export const SOCIAL_MEDIA_DETAILED_TYPE_KEYS = new Set([
  "brand-impersonation",
  "google-ad",
  "google-ads",
  "social-media-ad",
  "social-media-ads",
])

export function isSocialMediaDetailedIncidentType(type: string | undefined): boolean {
  const t = (type || "").trim().toLowerCase()
  return SOCIAL_MEDIA_DETAILED_TYPE_KEYS.has(t)
}

export function isBrandImpersonationType(type: string | undefined): boolean {
  return (type || "").trim().toLowerCase() === "brand-impersonation"
}

export function isFakeSocialMediaAdsType(type: string | undefined): boolean {
  const t = (type || "").trim().toLowerCase()
  return t === "google-ad" || t === "google-ads" || t === "social-media-ad" || t === "social-media-ads"
}
