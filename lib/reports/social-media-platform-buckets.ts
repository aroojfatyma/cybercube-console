export type PlatformBucketKey =
  | "facebook"
  | "instagram"
  | "tiktok"
  | "x"
  | "whatsapp"
  | "youtube"
  | "linkedin"
  | "snapchat"
  | "reddit"
  | "pinterest"
  | "other"

const PLATFORM_LABEL_EN: Record<PlatformBucketKey, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  x: "X",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  snapchat: "Snapchat",
  reddit: "Reddit",
  pinterest: "Pinterest",
  other: "Others",
}

const PLATFORM_LABEL_AR: Record<PlatformBucketKey, string> = {
  facebook: "فيسبوك",
  instagram: "إنستغرام",
  tiktok: "تيك توك",
  x: "إكس",
  whatsapp: "واتساب",
  youtube: "يوتيوب",
  linkedin: "لينكدإن",
  snapchat: "سناب شات",
  reddit: "ريديت",
  pinterest: "بينترست",
  other: "أخرى",
}

/** Host used with https://www.google.com/s2/favicons?domain=...&sz=32 */
const PLATFORM_FAVICON_DOMAIN: Partial<Record<PlatformBucketKey, string>> = {
  facebook: "facebook.com",
  instagram: "instagram.com",
  tiktok: "tiktok.com",
  x: "x.com",
  whatsapp: "whatsapp.com",
  youtube: "youtube.com",
  linkedin: "linkedin.com",
  snapchat: "snapchat.com",
  reddit: "reddit.com",
  pinterest: "pinterest.com",
}

export function getPlatformLabel(key: PlatformBucketKey, locale: "en" | "ar"): string {
  return locale === "ar" ? PLATFORM_LABEL_AR[key] : PLATFORM_LABEL_EN[key]
}

export function getPlatformFaviconDomain(key: PlatformBucketKey): string | undefined {
  return PLATFORM_FAVICON_DOMAIN[key]
}

export function inferPlatformBucket(platformSource: string, url: string): PlatformBucketKey {
  const s = `${platformSource || ""} ${url || ""}`.toLowerCase()
  if (/facebook|fb\.com|fbcdn/.test(s)) return "facebook"
  if (/instagram|instagr|cdninstagram/.test(s)) return "instagram"
  if (/tiktok|tiktokcdn/.test(s)) return "tiktok"
  if (
    /twitter\.com|t\.co|(?:^|[/\s])x\.com(?:\/|$)/.test(s) ||
    /\bx\s*\(twitter\)/i.test(platformSource || "")
  )
    return "x"
  if (/whatsapp|wa\.me/.test(s)) return "whatsapp"
  if (/youtube|youtu\.be/.test(s)) return "youtube"
  if (/linkedin/.test(s)) return "linkedin"
  if (/snapchat|snap\.chat/.test(s)) return "snapchat"
  if (/reddit/.test(s)) return "reddit"
  if (/pinterest|pinimg/.test(s)) return "pinterest"
  return "other"
}

export function aggregatePlatformCounts(
  items: Array<{ platformSource: string; url: string }>,
): Record<PlatformBucketKey, number> {
  const out: Record<PlatformBucketKey, number> = {
    facebook: 0,
    instagram: 0,
    tiktok: 0,
    x: 0,
    whatsapp: 0,
    youtube: 0,
    linkedin: 0,
    snapchat: 0,
    reddit: 0,
    pinterest: 0,
    other: 0,
  }
  for (const it of items) {
    const k = inferPlatformBucket(it.platformSource, it.url)
    out[k] += 1
  }
  return out
}

export type PlatformBarRow = {
  key: PlatformBucketKey | "others"
  label: string
  count: number
  faviconDomain?: string
}

/**
 * Top 5 buckets by count, then "Others" for the rest (label localized).
 */
export function buildPlatformBarRows(
  counts: Record<PlatformBucketKey, number>,
  locale: "en" | "ar",
): PlatformBarRow[] {
  const keys = (Object.keys(counts) as PlatformBucketKey[]).filter((k) => counts[k] > 0)
  const sorted = keys.sort((a, b) => counts[b] - counts[a])
  const top5 = sorted.slice(0, 5)
  const restSum = sorted.slice(5).reduce((s, k) => s + counts[k], 0)
  const rows: PlatformBarRow[] = top5.map((k) => ({
    key: k,
    label: getPlatformLabel(k, locale),
    count: counts[k],
    faviconDomain: getPlatformFaviconDomain(k),
  }))
  if (restSum > 0) {
    rows.push({
      key: "others",
      label: locale === "ar" ? "أخرى" : "Others",
      count: restSum,
      faviconDomain: undefined,
    })
  }
  return rows
}
