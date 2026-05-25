import { getAuthToken } from "@/lib/utils"

export type OrganizationBrandFields = {
  brandName?: string
  brand_name?: string
  name?: string
  logoUrl?: string | null
  logo_url?: string | null
}

const LOGO_MAX_BYTES = 2 * 1024 * 1024
const LOGO_ACCEPT = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "image/svg+xml"]

export const ORGANIZATION_AVATAR_VARIANTS = [
  "bg-primary text-primary-foreground",
  "bg-primary/80 text-primary-foreground",
  "bg-violet-600 text-white dark:bg-violet-500",
  "bg-sky-600 text-white dark:bg-sky-500",
  "bg-emerald-600 text-white dark:bg-emerald-500",
] as const

export function getOrganizationDisplayName(org: OrganizationBrandFields): string {
  return (org.brandName || org.brand_name || org.name || "Unnamed Organization").trim()
}

export function getOrganizationLogoUrl(org: OrganizationBrandFields | null | undefined): string | null {
  if (!org) return null
  const url = org.logoUrl ?? org.logo_url
  if (typeof url !== "string") return null
  const trimmed = url.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function getOrganizationInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2) || "?"
}

export function getOrganizationAvatarVariantClass(name: string): string {
  const hash = name.split("").reduce((a, b) => {
    a = (a << 5) - a + b.charCodeAt(0)
    return a & a
  }, 0)
  return ORGANIZATION_AVATAR_VARIANTS[Math.abs(hash) % ORGANIZATION_AVATAR_VARIANTS.length]
}

export function validateOrganizationLogoFile(file: File): string | null {
  if (!LOGO_ACCEPT.includes(file.type)) {
    return "Please upload a PNG, JPEG, WebP, GIF, or SVG image."
  }
  if (file.size > LOGO_MAX_BYTES) {
    return "Logo must be 2 MB or smaller."
  }
  return null
}

export async function uploadOrganizationLogo(file: File): Promise<{ url: string } | { error: string }> {
  const validation = validateOrganizationLogoFile(file)
  if (validation) return { error: validation }

  const token = getAuthToken()
  if (!token) return { error: "Not authenticated." }

  const formData = new FormData()
  formData.append("files", file)

  try {
    const res = await fetch("/api/upload/organization-logo", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { error: data?.error || "Failed to upload logo." }
    }
    const url = data?.urls?.[0]
    if (!url || typeof url !== "string") {
      return { error: "Upload succeeded but no URL was returned." }
    }
    return { url }
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to upload logo." }
  }
}
