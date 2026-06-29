/**
 * Maps Workspace create endpoint paths to drp-be bulk-create `type` values.
 * Must match backend enum exactly (singular: impersonated-domain, exposed-doc, …).
 */
const CREATE_ENDPOINT_TO_BULK_TYPE: Record<string, string> = {
  "/social-media/brand-impersonation": "brand-impersonation",
  "/social-media/vvip-impersonation": "vvip-impersonation",
  "/domain-watch/impersonated-domains": "impersonated-domain",
  "/data-exposure/exposed-docs": "exposed-doc",
  "/data-exposure/exposed-emails": "exposed-email",
  "/data-exposure/exposed-tokens": "exposed-token",
  "/data-exposure/exposed-repos": "exposed-repo",
  "/data-exposure/exposed-buckets": "exposed-bucket",
  "/data-exposure/exposed-pastes": "exposed-paste",
  "/malicious-sites/phishing": "phishing",
  "/malicious-sites/bogus-site": "bogus-site",
  "/malicious-sites/clone-site": "clone-site",
  "/malicious-sites/fake-survey": "fake-survey",
  "/malicious-sites/malicious-redirect": "malicious-redirect",
  "/malvertising/social-media-ads": "social-media-ad",
  "/malvertising/google-ads": "google-ad",
  "/incidents/fake-hiring": "fake-hiring",
  "/incidents/rogue-app": "rogue-app",
  "/incidents/lead-generation": "lead-generation",
  "/incidents/email-fraud": "email-fraud",
  "/incidents/fake-location": "fake-location",
  "/incidents/malware": "malware",
}

export function resolveBulkCreateIncidentType(createEndpoint: string): string {
  const normalized = createEndpoint.startsWith("/") ? createEndpoint : `/${createEndpoint}`
  if (CREATE_ENDPOINT_TO_BULK_TYPE[normalized]) {
    return CREATE_ENDPOINT_TO_BULK_TYPE[normalized]
  }
  const segments = normalized.split("/").filter(Boolean)
  return segments[segments.length - 1] ?? normalized.replace(/^\//, "")
}

const SOCIAL_TYPES_WITH_PLATFORM = new Set(["brand-impersonation", "vvip-impersonation"])

function matchesHost(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`)
}

/** Align platform with URL host when possible (e.g. Facebook URL → FACEBOOK). */
export function inferPlatformFromUrl(url: string, incidentType?: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "")
    if (matchesHost(host, "facebook.com") || matchesHost(host, "fb.com") || matchesHost(host, "fb.watch")) return "FACEBOOK"
    if (matchesHost(host, "twitter.com") || matchesHost(host, "x.com")) return "TWITTER"
    if (matchesHost(host, "linkedin.com")) return "LINKEDIN"
    if (matchesHost(host, "instagram.com")) return "INSTAGRAM"
    if (matchesHost(host, "tiktok.com")) return "TIKTOK"
    if (matchesHost(host, "youtube.com") || matchesHost(host, "youtu.be")) return "YOUTUBE"
    if (matchesHost(host, "telegram.org") || matchesHost(host, "t.me")) return "TELEGRAM"
    if (incidentType !== "brand-impersonation") return null

    if (matchesHost(host, "github.com")) return "GITHUB"
    if (matchesHost(host, "gitlab.com")) return "GITLAB"
    if (matchesHost(host, "bitbucket.org")) return "BITBUCKET"
    if (matchesHost(host, "pastebin.com")) return "PASTEBIN"
    if (matchesHost(host, "ghostbin.com")) return "GHOSTBIN"
    if (host === "play.google.com") return "GOOGLE_PLAY"
    if (matchesHost(host, "apps.apple.com") || matchesHost(host, "itunes.apple.com")) return "IOS"
    if (matchesHost(host, "amazonaws.com")) return "AWS_S3"
    if (matchesHost(host, "storage.googleapis.com") || matchesHost(host, "cloud.google.com")) return "GCP"
    if (matchesHost(host, "azurewebsites.net") || matchesHost(host, "blob.core.windows.net")) return "AZURE"
  } catch {
    /* ignore invalid URL */
  }
  return null
}

export function applyPlatformInference(
  incidentType: string,
  data: Record<string, unknown>,
): void {
  if (!SOCIAL_TYPES_WITH_PLATFORM.has(incidentType)) return
  const url = typeof data.url === "string" ? data.url : null
  if (!url) return
  const inferred = inferPlatformFromUrl(url, incidentType)
  if (inferred) {
    data.platform = inferred
  }
}
