export type PlatformSourceTheme = {
  label: string
  shortLabel: string
  className: string
}

const PLATFORM_SOURCE_THEMES: Record<string, PlatformSourceTheme> = {
  facebook: {
    label: "Facebook",
    shortLabel: "f",
    className: "border-[#1877F2]/30 bg-[#1877F2]/15 text-[#1877F2]",
  },
  instagram: {
    label: "Instagram",
    shortLabel: "IG",
    className: "border-[#E4405F]/30 bg-[#E4405F]/15 text-[#E4405F]",
  },
  x: {
    label: "X",
    shortLabel: "X",
    className: "border-foreground/20 bg-foreground/10 text-foreground",
  },
  tiktok: {
    label: "TikTok",
    shortLabel: "TT",
    className: "border-[#111111]/20 bg-[#111111]/10 text-foreground",
  },
  youtube: {
    label: "YouTube",
    shortLabel: "YT",
    className: "border-[#FF0000]/30 bg-[#FF0000]/15 text-[#D90429]",
  },
  linkedin: {
    label: "LinkedIn",
    shortLabel: "in",
    className: "border-[#0A66C2]/30 bg-[#0A66C2]/15 text-[#0A66C2]",
  },
  telegram: {
    label: "Telegram",
    shortLabel: "TG",
    className: "border-[#229ED9]/30 bg-[#229ED9]/15 text-[#229ED9]",
  },
  whatsapp: {
    label: "WhatsApp",
    shortLabel: "WA",
    className: "border-[#25D366]/30 bg-[#25D366]/15 text-[#1AA34A]",
  },
  snapchat: {
    label: "Snapchat",
    shortLabel: "SC",
    className: "border-[#FFFC00]/40 bg-[#FFFC00]/20 text-[#7A6B00]",
  },
  github: {
    label: "GitHub",
    shortLabel: "GH",
    className: "border-[#24292F]/30 bg-[#24292F]/10 text-foreground",
  },
  pastebin: {
    label: "Pastebin",
    shortLabel: "PB",
    className: "border-[#02456C]/30 bg-[#02456C]/15 text-[#02456C]",
  },
  virustotal: {
    label: "VirusTotal",
    shortLabel: "VT",
    className: "border-[#394EFF]/30 bg-[#394EFF]/15 text-[#394EFF]",
  },
  google_drive: {
    label: "Google Drive",
    shortLabel: "GD",
    className: "border-[#0F9D58]/30 bg-[#0F9D58]/15 text-[#0F9D58]",
  },
  scribd: {
    label: "Scribd",
    shortLabel: "SD",
    className: "border-[#1A7B4F]/30 bg-[#1A7B4F]/15 text-[#1A7B4F]",
  },
  dropbox: {
    label: "Dropbox",
    shortLabel: "DB",
    className: "border-[#0061FF]/30 bg-[#0061FF]/15 text-[#0061FF]",
  },
  onedrive: {
    label: "OneDrive",
    shortLabel: "OD",
    className: "border-[#0078D4]/30 bg-[#0078D4]/15 text-[#0078D4]",
  },
  box: {
    label: "Box",
    shortLabel: "BX",
    className: "border-[#0061D5]/30 bg-[#0061D5]/15 text-[#0061D5]",
  },
  mega: {
    label: "MEGA",
    shortLabel: "MG",
    className: "border-[#D9272E]/30 bg-[#D9272E]/15 text-[#D9272E]",
  },
  mediafire: {
    label: "MediaFire",
    shortLabel: "MF",
    className: "border-[#1299F3]/30 bg-[#1299F3]/15 text-[#1299F3]",
  },
  website: {
    label: "Website",
    shortLabel: "?",
    className: "border-border bg-muted/30 text-muted-foreground",
  },
  unknown: {
    label: "Website",
    shortLabel: "?",
    className: "border-border bg-muted/30 text-muted-foreground",
  },
}

export function normalizePlatformSource(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "unknown"
  const normalized = value.trim().toLowerCase()
  return normalized || "unknown"
}

export function formatPlatformSourceLabel(value: string | null | undefined): string {
  const normalized = normalizePlatformSource(value)
  const known = PLATFORM_SOURCE_THEMES[normalized]
  if (known) return known.label
  return normalized
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function getPlatformSourceTheme(value: string | null | undefined): PlatformSourceTheme {
  const normalized = normalizePlatformSource(value)
  return (
    PLATFORM_SOURCE_THEMES[normalized] ?? {
      label: formatPlatformSourceLabel(normalized),
      shortLabel: normalized
        .split("_")
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase())
        .join("")
        .slice(0, 2) || "?",
      className: "border-border bg-muted/30 text-muted-foreground",
    }
  )
}
