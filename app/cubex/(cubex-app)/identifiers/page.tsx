"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { creditDisplayRemaining } from "@/lib/me-subscription-credits"
import { notifyCreditError } from "@/lib/credit-error-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { toast, useToast } from "@/components/ui/use-toast"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { cn, getAuthToken } from "@/lib/utils"
import { findOrganizationBySelectedId, getOrgIdsToFetch, matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { infostealerService } from "@/app/cubex/(cubex-app)/leaks/services/infostealer-service"
import { breachService } from "@/app/cubex/(cubex-app)/leaks/services/breach-service"
import {
  AlertTriangle,
  Bug,
  Building2,
  CheckCircle,
  Edit,
  Eye,
  FileText,
  Flame,
  Globe,
  Image,
  Loader2,
  MailWarning,
  Megaphone,
  ShieldAlert,
  Smartphone,
  Trash2,
  Users,
  MapPin,
  Network,
  Settings2,
  TriangleAlert,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Scan,
  X,
} from "lucide-react"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { isValidEmail } from "@/app/cubex/(cubex-app)/workspace/utils/finding-validators"
import { IdentifiersSidebar, type IdentifierSection } from "./components/IdentifiersSidebar"
import { WhitelistingPanel } from "./components/WhitelistingPanel"
import { HostnameQueriesPanel } from "./components/HostnameQueriesPanel"

type ScanFrequency = "Every Hour" | "Daily" | "Weekly" | "Monthly" | "Custom"

/** Per-platform scan interval for Brand/VVIP/Sentiment (12h, 1d, 3d, 1w, 2w, 1m, 1q) */
export type PlatformScanFrequency = "12h" | "1d" | "3d" | "1w" | "2w" | "1m" | "1q"

const SCAN_PLATFORMS = [
  { id: "youtube", label: "YouTube" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "x", label: "X" },
  { id: "tiktok", label: "TikTok" },
  { id: "snapchat", label: "Snapchat" },
  { id: "telegram", label: "Telegram" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "reddit", label: "Reddit" },
  { id: "threads", label: "Threads" },
] as const

const SENTIMENT_SCAN_PLATFORMS = [
  { id: "x", label: "X" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
] as const

const SENTIMENT_FUTURE_SCAN_PLATFORMS = [{ id: "reddit", label: "Reddit" }] as const
type SentimentManualScanPlatform = (typeof SENTIMENT_SCAN_PLATFORMS)[number]["id"]
const SENTIMENT_SCAN_PLATFORM_IDS = new Set(SENTIMENT_SCAN_PLATFORMS.map((platform) => platform.id))

const PLATFORM_FREQUENCY_OPTIONS: { value: PlatformScanFrequency; label: string }[] = [
  { value: "12h", label: "12h" },
  { value: "1d", label: "1d" },
  { value: "3d", label: "3d" },
  { value: "1w", label: "1w" },
  { value: "2w", label: "2w" },
  { value: "1m", label: "1m" },
  { value: "1q", label: "1q" },
]
const DISABLED_SCAN_FREQUENCY = "disabled"

const LEAK_SCAN_POLL_INTERVAL_MS = 3000
const LEAK_SCAN_MAX_POLL_MS = 10 * 60 * 1000
const LEAK_SCAN_MAX_CONSECUTIVE_ERRORS = 3

function formatScanConfigTooltip(scanConfig: Record<string, string> | undefined): string {
  if (!scanConfig || Object.keys(scanConfig).length === 0) return ""
  const parts = Object.entries(scanConfig)
    .filter(([, v]) => v != null && v !== "")
    .map(([id, value]) => {
      const platform = SCAN_PLATFORMS.find((p) => p.id === id)
      return `${platform?.label ?? id}: ${value}`
    })
  return parts.join(" · ")
}

function sanitizeSentimentScanConfig(scanConfig: Record<string, string> | undefined): Record<string, string> {
  if (!scanConfig) return {}
  return Object.fromEntries(
    Object.entries(scanConfig).filter((entry): entry is [string, string] => {
      const [platformId, frequency] = entry
      return SENTIMENT_SCAN_PLATFORM_IDS.has(platformId) && typeof frequency === "string" && frequency.trim().length > 0
    }),
  )
}

type KeywordStatus = "Active" | "Inactive" | "Under Review"

type AddedBy = "System" | "Member"

type ResultsBreakdown = {
  threats: number
  noise: number
}

type KeywordEntry = {
  id: string
  value: string
  matchType: "Exact" | "Fuzzy"
  frequency: ScanFrequency
  customTime?: string
  status: KeywordStatus
  keywordType?: "Keyword" | "Phrase" | "Permutation"
  ruleType?: "Keyword" | "Regex"
  sensitive?: boolean
  updatedAt?: string
  organizationId?: string
  organization?: string
  addedBy?: AddedBy
  resultsBreakdown?: ResultsBreakdown
  legitAppUrl?: string
  hash?: string
  location?: string
  imageUrl?: string
  /** Per-platform scan frequency. Key = platform id, value = 12h|1d|3d|1w|2w|1m|1q */
  scanConfig?: Record<string, string>
}

type SentimentScanStatus = "running" | "completed" | "failed"

type SentimentScanRunResponse = {
  scanRunId: string
  status: SentimentScanStatus
  platforms: SentimentManualScanPlatform[]
  created: number
  duplicates: number
  failed: number
  empty: number
  errorMessage?: string | null
}

type SentimentScanHistoryItem = {
  scanRunId: string
  identifierId: string
  keyword: string
  organizationId: string
  org_id: string
  organizationName: string
  type: "manual" | "scheduled"
  platforms: SentimentManualScanPlatform[]
  lookbackDays: number
  status: SentimentScanStatus
  newFindingsCount: number
  duplicateCount: number
  failedCount: number
  emptyCount: number
  errorMessage?: string | null
  scanDate: string
  startedAt: string
  finishedAt?: string | null
  durationSeconds?: number | null
}

type VvipKeyword = {
  id: string
  value: string
  frequency: ScanFrequency
  customTime?: string
}

type SocialProfileEntry = {
  id: string
  platform: string
  url: string
}

type VvipProfile = {
  id: string
  organizationId?: string
  name: string
  title: string
  email: string
  organization?: string
  addedBy?: AddedBy
  /** Merged list from backend (name variants + nicknames + aliases). Use this for display and form. */
  keywords?: VvipKeyword[]
  /** @deprecated Prefer keywords. Kept for API backward compatibility. */
  nameVariants: VvipKeyword[]
  /** @deprecated Prefer keywords. Kept for API backward compatibility. */
  nicknames: VvipKeyword[]
  /** @deprecated Prefer keywords. Kept for API backward compatibility. */
  aliases: VvipKeyword[]
  platforms: string[]
  socialProfiles: SocialProfileEntry[]
  images: string[]
  status: KeywordStatus
  updatedAt?: string
  /** Per-platform scan frequency. Key = platform id, value = 12h|1d|3d|1w|2w|1m|1q */
  scanConfig?: Record<string, string>
}

type GeneratedVvipAiEntry = {
  full_name: string
  position: string
  keywords: string[]
}

type GeneratedIdentifiersAiResponse = {
  "Domain Watch": {
    "Keywords": string[]
    "Regex Patterns": string[]
  }
  "Brand Impersonation": string[]
  "VVIP Impersonation": GeneratedVvipAiEntry[]
  "Data Exposure": {
    "Documents": string[]
    "Tokens": string[]
    "Dev Profiles": string[]
    "Repos": string[]
    "Pastes": string[]
  }
  "Malicious Sites": {
    "Titles": string[]
    "Phrases": string[]
  }
  "Fake Ads": {
    "Fake Social Ads": string[]
    "Fake Google Ads": [string, string][]
  }
  "Fake Hiring": {
    keywords: string[]
  }
  "Rogue Apps": {
    "Package IDs": string[]
  }
  "Lead Generation": {
    "Keywords": string[]
  }
  "Fake Location": {
    "Keywords": string[]
  }
  "Malware": {
    "Keywords": string[]
  }
  "Sentiment Analysis": {
    keywords: string[]
  }
}

type GeneratedIdentifierSeed = {
  section: string
  identifierType: string
  value: string
  location?: string
  ruleType?: "Keyword" | "Regex"
}

type IncidentTypeConfig = {
  key: string
  label: string
  description: string
  status: "Active" | "Paused"
  icon: React.ElementType
  group: string
}

const incidentTypeConfigs: IncidentTypeConfig[] = [
  {
    key: "brand-impersonation",
    label: "Brand Impersonation",
    description: "Keywords used to detect brand impersonation across monitored platforms.",
    status: "Active",
    icon: ShieldAlert,
    group: "Brand Abuse",
  },
  {
    key: "vvip-impersonation",
    label: "VVIP Impersonation",
    description: "Profiles used to detect executive impersonation across platforms.",
    status: "Active",
    icon: Users,
    group: "Brand Abuse",
  },
  {
    key: "fake-social-accounts",
    label: "Fake Social Accounts",
    description: "Keywords used to detect fake social accounts abusing brand assets.",
    status: "Paused",
    icon: Users,
    group: "Brand Abuse",
  },
  {
    key: "cloned-sites",
    label: "Cloned Sites",
    description: "Keywords used to detect cloned brand sites and lookalikes.",
    status: "Active",
    icon: Globe,
    group: "Brand Abuse",
  },
  {
    key: "impersonated-domains",
    label: "Impersonated Domains",
    description: "Keywords used to detect impersonated domains.",
    status: "Active",
    icon: Globe,
    group: "Brand Abuse",
  },
  {
    key: "phishing",
    label: "Phishing",
    description: "Keywords used to detect phishing attempts and credential harvesters.",
    status: "Active",
    icon: AlertTriangle,
    group: "Fraud & Scams",
  },
  {
    key: "fake-surveys",
    label: "Fake Surveys",
    description: "Keywords used to detect fake surveys collecting user data.",
    status: "Paused",
    icon: FileText,
    group: "Fraud & Scams",
  },
  {
    key: "lead-generation",
    label: "Lead Generation",
    description: "Keywords used to detect suspicious lead generation campaigns.",
    status: "Active",
    icon: Building2,
    group: "Fraud & Scams",
  },
  {
    key: "email-fraud",
    label: "Email Fraud",
    description: "Keywords used to detect email fraud and impersonation.",
    status: "Active",
    icon: MailWarning,
    group: "Fraud & Scams",
  },
  {
    key: "fake-hiring",
    label: "Fake Hiring",
    description: "Keywords used to detect fake hiring schemes.",
    status: "Paused",
    icon: MailWarning,
    group: "Fraud & Scams",
  },
  {
    key: "fake-location",
    label: "Fake Location",
    description: "Keywords used to detect fake location listings.",
    status: "Paused",
    icon: Building2,
    group: "Fraud & Scams",
  },
  {
    key: "rogue-ads",
    label: "Rogue Ads",
    description: "Keywords used to detect rogue ad placements.",
    status: "Active",
    icon: Megaphone,
    group: "Infrastructure Abuse",
  },
  {
    key: "social-media-ads",
    label: "Social Media Ads",
    description: "Keywords used to detect social media ad abuse.",
    status: "Active",
    icon: Megaphone,
    group: "Infrastructure Abuse",
  },
  {
    key: "google-ads",
    label: "Google Ads",
    description: "Keywords used to detect abuse in Google Ads.",
    status: "Active",
    icon: Megaphone,
    group: "Infrastructure Abuse",
  },
  {
    key: "malicious-redirect",
    label: "Malicious Redirect",
    description: "Keywords used to detect malicious redirect infrastructure.",
    status: "Active",
    icon: Globe,
    group: "Infrastructure Abuse",
  },
  {
    key: "malicious-sites-titles",
    label: "Titles",
    description: "Titles used to detect malicious sites.",
    status: "Active",
    icon: ShieldAlert,
    group: "Malicious Sites",
  },
  {
    key: "malicious-sites-phrases",
    label: "Phrases",
    description: "Phrases used to detect malicious sites.",
    status: "Active",
    icon: ShieldAlert,
    group: "Malicious Sites",
  },
  {
    key: "malicious-sites-favicons",
    label: "Favicons",
    description: "Favicons used to detect malicious sites.",
    status: "Active",
    icon: ShieldAlert,
    group: "Malicious Sites",
  },
  {
    key: "malware",
    label: "Malware",
    description: "Keywords used to detect malware distribution.",
    status: "Paused",
    icon: Bug,
    group: "Infrastructure Abuse",
  },
  {
    key: "rogue-apps",
    label: "Rogue Apps",
    description: "Keywords used to detect rogue mobile applications.",
    status: "Active",
    icon: Smartphone,
    group: "Infrastructure Abuse",
  },
  {
    key: "leaks-hostnames",
    label: "Domains",
    description: "Domains used to detect leaked credentials and sensitive data.",
    status: "Active",
    icon: Eye,
    group: "Exposure",
  },
  {
    key: "leaks-bins",
    label: "Bins",
    description: "Bins used to detect leaked credentials and sensitive data.",
    status: "Active",
    icon: Eye,
    group: "Exposure",
  },
  {
    key: "exposed-docs",
    label: "Exposed Docs",
    description: "Keywords used to detect exposed documents.",
    status: "Paused",
    icon: FileText,
    group: "Exposure",
  },
  {
    key: "exposed-emails",
    label: "Exposed Emails",
    description: "Keywords used to detect exposed email lists.",
    status: "Active",
    icon: MailWarning,
    group: "Exposure",
  },
  {
    key: "exposed-tokens",
    label: "Exposed Tokens",
    description: "Keywords used to detect exposed access tokens.",
    status: "Active",
    icon: AlertTriangle,
    group: "Exposure",
  },
  {
    key: "exposed-repositories",
    label: "Exposed Repositories",
    description: "Keywords used to detect exposed code repositories.",
    status: "Paused",
    icon: FileText,
    group: "Exposure",
  },
  {
    key: "exposed-dev-profiles",
    label: "Dev Profiles",
    description: "Developer profiles used to detect exposed credentials.",
    status: "Active",
    icon: Users,
    group: "Exposure",
  },
  {
    key: "exposed-buckets",
    label: "Exposed Buckets",
    description: "Keywords used to detect exposed storage buckets.",
    status: "Active",
    icon: Globe,
    group: "Exposure",
  },
  {
    key: "exposed-pastes",
    label: "Exposed Pastes",
    description: "Keywords used to detect exposed paste records.",
    status: "Paused",
    icon: FileText,
    group: "Exposure",
  },
  {
    key: "logos",
    label: "Logos",
    description: "Manage brand logos for detection and monitoring.",
    status: "Active",
    icon: Image,
    group: "Brand Assets",
  },
  {
    key: "sentiment-analysis",
    label: "Sentiment Analysis",
    description: "Keywords used to monitor sentiment around brand-related terms.",
    status: "Active",
    icon: Flame,
    group: "Brand Abuse",
  },
]

const scanFrequencyOptions: ScanFrequency[] = ["Every Hour", "Daily", "Weekly", "Monthly", "Custom"]
const statusOptions: KeywordStatus[] = ["Active", "Inactive", "Under Review"]
const keywordTypeOptions: Array<KeywordEntry["keywordType"]> = ["Keyword", "Phrase", "Permutation"]

// Mapping from section/subsection to incident type key
const sectionToIncidentTypeMap: Record<string, Record<string, string>> = {
  "Domain Watch": {
    Keywords: "impersonated-domains",
    "Regex Patterns": "impersonated-domains",
  },
  "Brand Impersonation": {
    "": "brand-impersonation",
    Keywords: "brand-impersonation",
  },
  "VVIP Impersonation": {
    "": "vvip-impersonation",
    "VVIP Profiles": "vvip-impersonation",
  },
  "Data Exposure": {
    Documents: "exposed-docs",
    Tokens: "exposed-tokens",
    "Dev Profiles": "exposed-dev-profiles",
    Repos: "exposed-repositories",
    Pastes: "exposed-pastes",
  },
  "Malicious Sites": {
    Titles: "malicious-sites-titles",
    Phrases: "malicious-sites-phrases",
    Favicons: "malicious-sites-favicons",
  },
  "Fake Ads": {
    "Fake Social Ads": "social-media-ads",
    "Fake Google Ads": "google-ads",
  },
  "Fake Hiring": {
    "": "fake-hiring",
    Keywords: "fake-hiring",
  },
  "Rogue Apps": {
    "": "rogue-apps",
    "Package IDs": "rogue-apps",
  },
  "Lead Generation": {
    "": "lead-generation",
    Keywords: "lead-generation",
  },
  "Fake Location": {
    "": "fake-location",
    Keywords: "fake-location",
  },
  "Malware": {
    "": "malware",
    Keywords: "malware",
  },
  "Leaks": {
    "": "leaks-hostnames",
    Domains: "leaks-hostnames",
    Bins: "leaks-bins",
  },
  "Sentiment Analysis": {
    "": "sentiment-analysis",
    Keywords: "sentiment-analysis",
  },
  "Logos": {
    "": "logos",
    "Logo Variants": "logos",
  },
}

function resolveSectionNavigationForIncidentType(
  incidentType: string,
): { section: string; subsection: string } | null {
  for (const [section, subsectionMap] of Object.entries(sectionToIncidentTypeMap)) {
    for (const [subsection, typeKey] of Object.entries(subsectionMap)) {
      if (typeKey === incidentType) {
        return { section, subsection: subsection || Object.keys(subsectionMap)[0] || "" }
      }
    }
  }
  return null
}

function findIncidentTypeForIdentifierId(
  keywordStore: Record<string, KeywordEntry[]>,
  identifierId: string,
): string | null {
  for (const [typeKey, entries] of Object.entries(keywordStore)) {
    if (entries.some((entry) => entry.id === identifierId)) {
      return typeKey
    }
  }
  return null
}

/** Map UI section label + subsection to DB section enum and identifier_type for API. */
function toDbSectionAndType(
  sectionLabel: string,
  subsection: string
): { section: string; identifierType: string } {
  const sub = (subsection || "").trim()
  switch (sectionLabel) {
    case "Domain Watch":
      return { section: "DOMAIN_WATCH", identifierType: sub === "Regex Patterns" ? "REGEX" : "KEYWORD" }
    case "Brand Impersonation":
      return { section: "BRAND_IMPERSONATION", identifierType: "KEYWORD" }
    case "Data Exposure":
      if (sub === "Tokens") return { section: "DATA_EXPOSURE", identifierType: "TOKEN" }
      if (sub === "Dev Profiles") return { section: "DATA_EXPOSURE", identifierType: "PROFILE_URL" }
      if (sub === "Repos") return { section: "DATA_EXPOSURE", identifierType: "REPO" }
      if (sub === "Pastes") return { section: "DATA_EXPOSURE", identifierType: "PASTE" }
      return { section: "DATA_EXPOSURE", identifierType: "KEYWORD" }
    case "Malicious Sites":
      if (sub === "Phrases") return { section: "MALICIOUS_SITES", identifierType: "PHRASE" }
      if (sub === "Favicons") return { section: "MALICIOUS_SITES", identifierType: "FAVICON_HASH" }
      return { section: "MALICIOUS_SITES", identifierType: "TITLE" }
    case "Fake Ads":
      if (sub === "Fake Google Ads") {
        return { section: "FAKE_ADS", identifierType: "GOOGLE_ADS" }
      }
      return { section: "FAKE_ADS", identifierType: "KEYWORD" }
    case "Fake Hiring":
      return { section: "FAKE_HIRING", identifierType: "KEYWORD" }
    case "Rogue Apps":
      return { section: "ROGUE_APPS", identifierType: "KEYWORD" }
    case "Lead Generation":
      return { section: "LEAD_GENERATION", identifierType: "KEYWORD" }
    case "Fake Location":
      return { section: "FAKE_LOCATION", identifierType: "KEYWORD" }
    case "Malware":
      return { section: "MALWARE", identifierType: "KEYWORD" }
    case "Leaks":
      if (sub === "Bins") return { section: "LEAKS", identifierType: "BIN" }
      return { section: "LEAKS", identifierType: "HOSTNAME" }
    case "Sentiment Analysis":
      return { section: "SENTIMENT_ANALYSIS", identifierType: "KEYWORD" }
    case "Logos":
      return {
        section: sectionLabel.toUpperCase().replace(/\s+/g, "_"),
        identifierType: "KEYWORD",
      }
    default:
      return { section: "BRAND_IMPERSONATION", identifierType: "KEYWORD" }
  }
}

const identifierSections: IdentifierSection[] = [
  {
    label: "Domain Watch",
    icon: Globe,
    description: "Monitor suspicious domains that imitate brand infrastructure.",
    subsections: ["Keywords", "Regex Patterns", "Hostname Queries"],
  },
  {
    label: "Brand Impersonation",
    icon: Users,
    description: "Keywords used to detect brand impersonation across monitored platforms.",
    subsections: ["Keywords"],
  },
  {
    label: "VVIP Impersonation",
    icon: Users,
    description: "Profiles used to detect executive impersonation across platforms.",
    subsections: ["VVIP Profiles"],
  },
  {
    label: "Data Exposure",
    icon: Network,
    description: "Investigate leaked or exposed data across the open web and dark web.",
    subsections: ["Documents", "Tokens", "Dev Profiles", "Repos", "Pastes"],
  },
  {
    label: "Malicious Sites",
    icon: ShieldAlert,
    description: "Review phishing, clones, and malicious redirect infrastructure.",
    subsections: ["Titles", "Phrases", "Favicons"],
  },
  {
    label: "Fake Ads",
    icon: Megaphone,
    description: "Monitor paid placements abusing brand keywords.",
    subsections: ["Fake Social Ads", "Fake Google Ads"],
  },
  {
    label: "Fake Hiring",
    icon: MailWarning,
    description: "Identify fraudulent recruitment and HR outreach.",
    subsections: ["Keywords"],
  },
  {
    label: "Rogue Apps",
    icon: Smartphone,
    description: "Surface mobile apps mimicking official properties.",
    subsections: ["Package IDs"],
  },
  {
    label: "Lead Generation",
    icon: Building2,
    description: "Assess suspicious lead capture flows and forms.",
    subsections: ["Keywords"],
  },
  {
    label: "Fake Location",
    icon: MapPin,
    description: "Monitor fake listings and location spoofing.",
    subsections: ["Keywords"],
  },
  {
    label: "Malware",
    icon: Bug,
    description: "Track malicious payloads tied to brand abuse.",
    subsections: ["Keywords"],
  },
  {
    label: "Leaks",
    icon: Eye,
    description: "Keywords used to detect leaked credentials and sensitive data.",
    subsections: ["Domains", "Bins"],
  },
  {
    label: "Sentiment Analysis",
    icon: Flame,
    description: "Monitor sentiment around brand-related keywords.",
    subsections: ["Keywords"],
  },
  {
    label: "Logos",
    icon: Image,
    description: "Manage brand logos for detection.",
    subsections: ["Logo Variants"],
  },
  {
    label: "Whitelisting",
    icon: CheckCircle,
    description: "Trusted profiles, domains, and keywords excluded from detection.",
    subsections: [],
  },
]

const IDENTIFIER_INCIDENT_TYPE_KEYS = [
  "impersonated-domains",
  "brand-impersonation",
  "exposed-docs",
  "exposed-tokens",
  "exposed-dev-profiles",
  "exposed-repositories",
  "exposed-pastes",
  "malicious-sites-titles",
  "malicious-sites-phrases",
  "malicious-sites-favicons",
  "social-media-ads",
  "google-ads",
  "fake-hiring",
  "rogue-apps",
  "lead-generation",
  "fake-location",
  "malware",
  "leaks-hostnames",
  "leaks-bins",
  "sentiment-analysis",
  "logos",
] as const

const emptyKeywordStore = (): Record<string, KeywordEntry[]> =>
  Object.fromEntries(IDENTIFIER_INCIDENT_TYPE_KEYS.map((k) => [k, [] as KeywordEntry[]])) as Record<string, KeywordEntry[]>

const formatFrequency = (frequency: ScanFrequency, customTime?: string) => {
  if (frequency !== "Custom") return frequency
  return customTime ? `Custom @ ${customTime}` : "Custom"
}

const MAX_REGEX_LENGTH = 500

/** True if string looks like an image URL (for display). */
function isImageUrl(s: string): boolean {
  return typeof s === "string" && (s.startsWith("http://") || s.startsWith("https://"))
}

/** Returns { valid: true } or { valid: false, error: string } for regex subsection. */
function validateRegexPattern(value: string): { valid: boolean; error?: string } {
  const trimmed = value.trim()
  if (!trimmed) return { valid: false, error: "Enter a regex pattern." }
  if (trimmed.length > MAX_REGEX_LENGTH) {
    return { valid: false, error: `Pattern must be at most ${MAX_REGEX_LENGTH} characters.` }
  }
  try {
    new RegExp(trimmed)
    return { valid: true }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid regex syntax."
    return { valid: false, error: message }
  }
}

type ResultSignal = "high-noise" | "mixed" | "high-threats"

function getResultSignal(entry: KeywordEntry): ResultSignal | null {
  const rb = entry.resultsBreakdown
  if (!rb || (rb.threats === 0 && rb.noise === 0)) return null
  const total = rb.threats + rb.noise
  if (total === 0) return null
  const ratio = rb.threats / total
  if (ratio < 0.33) return "high-noise"
  if (ratio <= 0.66) return "mixed"
  return "high-threats"
}

const signalConfig: Record<
  ResultSignal,
  { label: string; meaning: string; rowClass: string; Icon: React.ElementType; iconClass: string }
> = {
  "high-noise": {
    label: "High Noise",
    meaning: "Keyword is generating false positives.",
    rowClass: "bg-rose-50/50 dark:bg-rose-950/15 text-foreground",
    Icon: TriangleAlert,
    iconClass: "text-amber-500 dark:text-amber-400",
  },
  mixed: {
    label: "Mixed",
    meaning: "Sometimes useful, sometimes noisy.",
    rowClass: "bg-muted/25 dark:bg-muted/10 text-foreground",
    Icon: AlertTriangle,
    iconClass: "text-muted-foreground",
  },
  "high-threats": {
    label: "High Threats",
    meaning: "Very strong detection signal.",
    rowClass: "bg-emerald-50/50 dark:bg-emerald-950/15 text-foreground",
    Icon: Flame,
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
}

/** Normalize org ID for comparison (API may return with or without hyphens; DB returns canonical UUID). */
function normalizeOrgId(id: string | undefined): string {
  if (!id || typeof id !== "string") return ""
  return id.replace(/-/g, "").toLowerCase()
}

/** True if id is a valid UUID or 32-char hex (Cubex/Neon accept both; numeric ids cause 500). */
function isUuidOrgId(id: string | undefined): boolean {
  if (!id || typeof id !== "string") return false
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    /^[0-9a-f]{32}$/i.test(id)
  )
}

/** Merge identifiersByType from API into accumulator (used by initial load and refetch). */
function mergeByIdentifiers(
  acc: Record<string, KeywordEntry[]>,
  byType: Record<string, KeywordEntry[]>
): Record<string, KeywordEntry[]> {
  for (const key of IDENTIFIER_INCIDENT_TYPE_KEYS) {
    const list = byType[key]
    if (Array.isArray(list)) acc[key] = [...(acc[key] ?? []), ...list]
  }
  // Backward compat: old backend may still return "leaks"; show under Domains
  const legacyLeaks = byType["leaks"]
  if (Array.isArray(legacyLeaks) && legacyLeaks.length > 0) {
    acc["leaks-hostnames"] = [...(acc["leaks-hostnames"] ?? []), ...legacyLeaks]
  }
  return acc
}

/** Resolve organization name from id; prefers existingName, then availableOrgs, then allOrgs. */
function resolveOrgName(
  orgId: string | undefined,
  existingName: string | undefined,
  availableOrgs: { id: string; name: string }[],
  allOrgs: { id: string; name: string }[]
): string {
  if (existingName && existingName.trim()) return existingName.trim()
  if (!orgId) return ""
  const norm = normalizeOrgId(orgId)
  return availableOrgs.find((o) => normalizeOrgId(o.id) === norm)?.name ?? allOrgs.find((o) => normalizeOrgId(o.id) === norm)?.name ?? ""
}

/** Extract error message from API response for toasts. */
function getApiError(res: { error?: string }): string {
  return (res as { error?: string }).error ?? "Something went wrong"
}

function formatSentimentScanPlatform(platform: string): string {
  return SENTIMENT_SCAN_PLATFORMS.find((item) => item.id === platform)?.label ?? platform
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function formatDuration(seconds?: number | null): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return "—"
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return remainder > 0 ? `${minutes}m ${remainder}s` : `${minutes}m`
}

function scanStatusBadgeClass(status: SentimentScanStatus): string {
  if (status === "completed") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
  if (status === "failed") return "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
  return "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300"
}

function toastApiError(
  res: { error?: string },
  title: string,
  options?: { organizationName?: string | null },
) {
  const msg = getApiError(res)
  if (notifyCreditError(msg, options)) return
  toast({ title, description: msg, variant: "destructive" })
}

export default function IdentifiersPage() {
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()

  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
    }
    return organizations
  }, [organizations, selectedOrganizations])

  const [activeSection, setActiveSection] = useState(identifierSections[0].label)
  const initialSubsection = identifierSections[0].subsections.length > 0 
    ? identifierSections[0].subsections[0] 
    : ""
  const [activeSubsection, setActiveSubsection] = useState(initialSubsection)
  const [keywordStore, setKeywordStore] = useState<Record<string, KeywordEntry[]>>(emptyKeywordStore)
  const [vvipProfiles, setVvipProfiles] = useState<VvipProfile[]>([])
  const [keywordSearch, setKeywordSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<KeywordStatus | "all">("all")
  const [addedByFilter, setAddedByFilter] = useState<AddedBy | "all">("all")
  const [matchTypeFilter, setMatchTypeFilter] = useState<"all" | "Exact" | "Fuzzy">("all")
  const [dateRangePreset, setDateRangePreset] = useState("Last year")
  const [customDateRange, setCustomDateRange] = useState({ from: "", to: "" })
  const [keywordModalOpen, setKeywordModalOpen] = useState(false)
  const [editingKeywordId, setEditingKeywordId] = useState<string | null>(null)
  const [keywordForm, setKeywordForm] = useState<KeywordEntry>({
    id: "",
    value: "",
    matchType: "Exact",
    frequency: "Daily",
    customTime: "",
    status: "Active" as KeywordStatus,
    keywordType: "Keyword",
    ruleType: "Keyword",
    sensitive: false,
  })
  const [keywordBulkInput, setKeywordBulkInput] = useState("")
  const [isSavingKeyword, setIsSavingKeyword] = useState(false)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [vvipModalOpen, setVvipModalOpen] = useState(false)
  const [editingVvipId, setEditingVvipId] = useState<string | null>(null)
  const [isSavingVvipProfile, setIsSavingVvipProfile] = useState(false)
  const [vvipForm, setVvipForm] = useState<{
    name: string
    title: string
    email: string
    organization: string
    addedBy: AddedBy
    keywords: VvipKeyword[]
    platforms: string[]
    socialProfiles: SocialProfileEntry[]
    images: (string | File)[]
    status: KeywordStatus
  }>({
    name: "",
    title: "",
    email: "",
    organization: "",
    addedBy: "Member",
    keywords: [],
    platforms: [],
    socialProfiles: [],
    images: [],
    status: "Active",
  })
  /** VVIP image viewer modal: list of URLs and current index. */
  const [imageViewer, setImageViewer] = useState<{ urls: string[]; index: number } | null>(null)
  const [scanConfigModalOpen, setScanConfigModalOpen] = useState(false)
  const [scanConfigTarget, setScanConfigTarget] = useState<{ type: "keyword" | "vvip"; id: string } | null>(null)
  const [scanConfigForm, setScanConfigForm] = useState<Record<string, string>>({})
  const [isSavingScanConfig, setIsSavingScanConfig] = useState(false)
  const [scanningSentimentKeywordId, setScanningSentimentKeywordId] = useState<string | null>(null)
  const [sentimentScanModalOpen, setSentimentScanModalOpen] = useState(false)
  const [sentimentScanTarget, setSentimentScanTarget] = useState<KeywordEntry | null>(null)
  const [sentimentScanPlatforms, setSentimentScanPlatforms] = useState<SentimentManualScanPlatform[]>([
    ...SENTIMENT_SCAN_PLATFORMS.map((platform) => platform.id),
  ])
  const [sentimentScanLookbackDays, setSentimentScanLookbackDays] = useState("30")
  const [activeSentimentScan, setActiveSentimentScan] = useState<SentimentScanRunResponse | null>(null)
  const [sentimentScanHistory, setSentimentScanHistory] = useState<SentimentScanHistoryItem[]>([])
  const [isLoadingSentimentScanHistory, setIsLoadingSentimentScanHistory] = useState(false)
  const [sentimentScanHistoryError, setSentimentScanHistoryError] = useState<string | null>(null)
  const sentimentScanPollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [isGeneratingIdentifiers, setIsGeneratingIdentifiers] = useState(false)
  /** Per-section (incident type) active/paused override; used by the top-right toggle. */
  const [sectionStatusOverrides, setSectionStatusOverrides] = useState<Record<string, "Active" | "Paused">>({})
  /** True while refetching the current section (identifiers or VVIP). */
  const [isRefreshingSection, setIsRefreshingSection] = useState(false)
  const [isInfostealerScanning, setIsInfostealerScanning] = useState(false)
  const [isBreachScanning, setIsBreachScanning] = useState(false)
  const [infostealerScanStatus, setInfostealerScanStatus] = useState<string | null>(null)
  const [breachScanStatus, setBreachScanStatus] = useState<string | null>(null)
  /** True while the main identifiers/VVIP dataset is loading for the current org scope. */
  const [isLoadingIdentifiersData, setIsLoadingIdentifiersData] = useState(true)
  /** Pending delete for confirmation modal: keyword (identifier) or VVIP profile. */
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: "keyword"; id: string; label?: string }
    | { type: "keyword-bulk"; ids: string[]; count: number }
    | { type: "vvip"; id: string; name: string }
    | null
  >(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [selectedKeywordIds, setSelectedKeywordIds] = useState<Set<string>>(new Set())
  /** Inline validation errors for the keyword/identifier form (value, organization, customTime). */
  const [keywordFormErrors, setKeywordFormErrors] = useState<Record<string, string>>({})
  /** Inline validation errors for the VVIP form (name, title, organization, etc.). */
  const [vvipFormErrors, setVvipFormErrors] = useState<Record<string, string>>({})
  /** Regex subsection: sample text for "Test this pattern" and last result. */
  const [regexTestSample, setRegexTestSample] = useState("")
  const [regexTestResult, setRegexTestResult] = useState<"matches" | "no-match" | "invalid" | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const lastHandledDeepLink = useRef<string | null>(null)
  const pendingDeepLinkRef = useRef<{ kind: "keyword" | "vvip"; id: string } | null>(null)
  const [highlightTargetId, setHighlightTargetId] = useState<string | null>(null)
  const [itemsPerPage, setItemsPerPage] = useState(10)

  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [isProfileResolved, setIsProfileResolved] = useState(false)
  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile")
      .then((res) => {
        if (cancelled || res.error) return
        const data = res.data as { userType?: string }
        setProfileUserType(data?.userType ?? null)
      })
      .finally(() => {
        if (!cancelled) setIsProfileResolved(true)
      })
    return () => { cancelled = true }
  }, [])

  const isInternalUser = isInternalStaffUserType(profileUserType)
  const isClientUser = profileUserType != null && String(profileUserType).toLowerCase() === "client"

  const keywordCredits = useOrgScopedCredits({
    isInternalUser,
    enabled: isProfileResolved,
    selectedOrganizations,
    organizations,
    creditType: "cubex_keywords",
    platform: "DRP",
  })

  const vvipCredits = useOrgScopedCredits({
    isInternalUser,
    enabled: isProfileResolved && (isInternalUser || isClientUser),
    selectedOrganizations,
    organizations,
    creditType: "vvip_profile",
    platform: "EASM",
  })

  const keywordCreditSummary = keywordCredits.creditSummary
    ? {
        remaining: creditDisplayRemaining(keywordCredits.creditSummary),
        allocated: Math.max(0, keywordCredits.creditSummary.allocated),
        consumed: Math.max(0, keywordCredits.creditSummary.consumed),
        unlimited: keywordCredits.creditSummary.unlimited,
      }
    : null
  const keywordCreditsLoading = keywordCredits.creditLoading

  const vvipProfileBalance =
    vvipCredits.creditSummary == null ? null : creditDisplayRemaining(vvipCredits.creditSummary)

  const orgIdsToFetch = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return availableOrganizations.map((org) => org.id)
    }
    // "All organizations" behavior:
    // - internal/system users: single all-org request (orgIdsToFetch = [])
    // - client users: per-org requests only for organizations returned by /organizations (authorized orgs)
    if (isInternalUser) return []
    return availableOrganizations.map((org) => org.id)
  }, [availableOrganizations, isInternalUser, selectedOrganizations])

  /** When true, we request all orgs in one call (no organizationId). Limited to internal/system users. */
  const fetchAllOrgs = selectedOrganizations.length === 0 && isInternalUser

  useEffect(() => {
    if (!isProfileResolved) return
    let cancelled = false
    const baseEmpty = emptyKeywordStore()

    const loadIdentifiersData = async () => {
      setIsLoadingIdentifiersData(true)

      try {
        if (fetchAllOrgs) {
          const [identifiersRes, profilesRes] = await Promise.all([
            apiClient.get<{ identifiersByType?: Record<string, KeywordEntry[]> }>("/cubex/identifiers"),
            apiClient.get<{ profiles?: VvipProfile[] }>("/cubex/vvip-profiles"),
          ])

          if (cancelled) return

          if (identifiersRes.error || !identifiersRes.data) {
            setKeywordStore(baseEmpty)
          } else {
            const byType = (identifiersRes.data as { identifiersByType?: Record<string, KeywordEntry[]> }).identifiersByType
            setKeywordStore(byType && typeof byType === "object" ? mergeByIdentifiers(baseEmpty, byType) : baseEmpty)
          }

          if (profilesRes.error || !profilesRes.data) {
            setVvipProfiles([])
          } else {
            const profiles = (profilesRes.data as { profiles?: VvipProfile[] }).profiles
            setVvipProfiles(Array.isArray(profiles) ? profiles : [])
          }

          return
        }

        if (orgIdsToFetch.length === 0) {
          setKeywordStore(emptyKeywordStore())
          setVvipProfiles([])
          return
        }

        const [identifierResponses, profileResponses] = await Promise.all([
          Promise.all(
            orgIdsToFetch.map((orgId) =>
              apiClient.get<{ identifiersByType?: Record<string, KeywordEntry[]> }>(
                `/cubex/identifiers?${new URLSearchParams({ organizationId: orgId })}`
              )
            )
          ),
          Promise.all(
            orgIdsToFetch.map((orgId) =>
              apiClient.get<{ profiles?: VvipProfile[] }>(
                `/cubex/vvip-profiles?${new URLSearchParams({ organizationId: orgId })}`
              )
            )
          ),
        ])

        if (cancelled) return

        const merged = identifierResponses.reduce<Record<string, KeywordEntry[]>>(
          (acc, res) => {
            if (res.error || !res.data) return acc
            const byType = (res.data as { identifiersByType?: Record<string, KeywordEntry[]> }).identifiersByType
            if (byType && typeof byType === "object") return mergeByIdentifiers(acc, byType)
            return acc
          },
          { ...baseEmpty }
        )
        setKeywordStore(merged)

        const allProfiles = profileResponses.flatMap((res) => {
          if (res.error || !res.data) return []
          const profiles = (res.data as { profiles?: VvipProfile[] }).profiles
          return Array.isArray(profiles) ? profiles : []
        })
        setVvipProfiles(allProfiles)
      } finally {
        if (!cancelled) {
          setIsLoadingIdentifiersData(false)
        }
      }
    }

    loadIdentifiersData()
    return () => { cancelled = true }
  }, [fetchAllOrgs, isProfileResolved, orgIdsToFetch.join(",")])

  const { canEditIdentifier, canAddVvip, canAddIdentifier, canRescanLeaks } = useCubeXRbac()
  const canEditIdentifiers = canEditIdentifier
  const canAddKeywords = canAddIdentifier
  const canAddVvipProfile =
    (canAddVvip || (isClientUser && canAddIdentifier))
      ? vvipCredits.needsHeaderOrgPick && vvipCredits.billingOrgNumericId == null
        ? false
        : vvipCredits.hasCredits || vvipCredits.creditSummary?.unlimited === true
      : false

  // Get current section
  const currentSection = useMemo(
    () => identifierSections.find((section) => section.label === activeSection) ?? identifierSections[0],
    [activeSection],
  )

  // Get available subsections
  const availableSubsections = currentSection.subsections.length
    ? currentSection.subsections
    : [currentSection.label]

  const resolvedActiveSubsection = activeSubsection || availableSubsections[0]

  // Map section/subsection to incident type key
  const getActiveType = useMemo(() => {
    const sectionMap = sectionToIncidentTypeMap[activeSection]
    if (!sectionMap) return incidentTypeConfigs[0].key
    
    const incidentTypeKey = sectionMap[resolvedActiveSubsection] || sectionMap[""]
    return incidentTypeKey || incidentTypeConfigs[0].key
  }, [activeSection, resolvedActiveSubsection])

  const activeType = getActiveType
  const activeConfig = incidentTypeConfigs.find((type) => type.key === activeType) ?? incidentTypeConfigs[0]
  const resolvedSectionStatus = sectionStatusOverrides[activeType] ?? activeConfig.status
  const keywords = keywordStore[activeType] ?? []

  const sectionStatusByLabel = useMemo(() => {
    const out: Record<string, "Active" | "Paused"> = {}
    for (const section of identifierSections) {
      out[section.label] = "Active"
    }
    return out
  }, [])

  const isWhitelisting = activeSection === "Whitelisting"
  const isVvip = activeType === "vvip-impersonation"
  const isBrandImpersonation = activeType === "brand-impersonation"
  const isSentimentAnalysis = activeType === "sentiment-analysis"
  const hasSentimentKeywordPoolForClient =
    keywordCreditSummary != null &&
    (keywordCreditSummary.unlimited === true || keywordCreditSummary.remaining > 0)
  /** cubex_keywords applies only to Sentiment Analysis keywords; other sections are not capped by this pool. */
  const hasKeywordCreditsRemaining =
    !isSentimentAnalysis ||
    (isInternalUser || isClientUser
      ? keywordCredits.needsHeaderOrgPick && keywordCredits.billingOrgNumericId == null
        ? false
        : keywordCredits.hasCredits || keywordCredits.creditSummary?.unlimited === true
      : hasSentimentKeywordPoolForClient)
  const supportsPlatformScanConfig = isBrandImpersonation || isSentimentAnalysis
  const scanConfigPlatforms = isSentimentAnalysis ? SENTIMENT_SCAN_PLATFORMS : SCAN_PLATFORMS
  const supportsKeywordTypes = activeType === "phishing" || activeType === "cloned-sites"
  const isDomainImpersonation = activeType === "impersonated-domains"
  const isDomainWatchKeywordsTab = activeSection === "Domain Watch" && resolvedActiveSubsection === "Keywords"
  const isDomainWatchRegexTab = activeSection === "Domain Watch" && resolvedActiveSubsection === "Regex Patterns"
  const isHostnameQueriesTab = activeSection === "Domain Watch" && resolvedActiveSubsection === "Hostname Queries"
  const isMaliciousSitesTitles = activeType === "malicious-sites-titles"
  const isMaliciousSitesPhrases = activeType === "malicious-sites-phrases"
  const isMaliciousSitesFavicons = activeType === "malicious-sites-favicons"
  const isDataExposureDevProfiles = activeType === "exposed-dev-profiles"
  const isDataExposureKeywordTab =
    activeType === "exposed-docs" ||
    activeType === "exposed-tokens" ||
    activeType === "exposed-repositories" ||
    activeType === "exposed-pastes"
  const isFakeAds = activeType === "social-media-ads" || activeType === "google-ads"
  const isFakeLocation = activeType === "fake-location"
  const isRogueApps = activeType === "rogue-apps"
  const isLogos = activeType === "logos"
  const isLeaks = activeType === "leaks-hostnames" || activeType === "leaks-bins"
  const isLeaksHostnames = activeSection === "Leaks" && resolvedActiveSubsection === "Domains"
  const isLeaksBins = activeSection === "Leaks" && resolvedActiveSubsection === "Bins"
  const showsLocationColumn = isFakeAds || isFakeLocation
  const supportsBulkTextAdd = !editingKeywordId && !isLogos && !isDomainWatchRegexTab

  // Reset subsection when section changes
  const handleSectionChange = (section: string) => {
    setActiveSection(section)
    const newSection = identifierSections.find((s) => s.label === section)
    if (newSection && newSection.subsections.length > 0) {
      setActiveSubsection(newSection.subsections[0])
    } else {
      setActiveSubsection("")
    }
  }

  const dateRange = useMemo(() => {
    if (dateRangePreset === "Custom Range") {
      return {
        from: customDateRange.from || "1970-01-01",
        to: customDateRange.to || new Date().toISOString().slice(0, 10),
      }
    }
    const sourceDates = (isVvip ? vvipProfiles : keywords)
      .map((item) => item.updatedAt)
      .filter((date): date is string => Boolean(date))
      .map((date) => new Date(date))
    const latest = sourceDates.length ? new Date(Math.max(...sourceDates.map((date) => date.getTime()))) : new Date()
    const format = (date: Date) => date.toISOString().slice(0, 10)
    if (dateRangePreset === "Last 24 hours") {
      const from = new Date(latest)
      from.setHours(latest.getHours() - 24)
      return { from: format(from), to: format(latest) }
    }
    const days =
      dateRangePreset === "Last 7 days"
        ? 7
        : dateRangePreset === "Last 30 days"
          ? 30
          : dateRangePreset === "Last 90 days"
            ? 90
            : dateRangePreset === "Last year"
              ? 365
              : 365
    const start = new Date(latest)
    start.setDate(latest.getDate() - days)
    return { from: format(start), to: format(latest) }
  }, [customDateRange.from, customDateRange.to, dateRangePreset, isVvip, keywords, vvipProfiles])

  const filteredKeywords = useMemo(() => {
    if (isVvip) return []
    const normalized = keywordSearch.trim().toLowerCase()
    const activeStatuses = statusFilter === "all" ? statusOptions : [statusFilter]
    return keywords.filter((entry) => {
      const matchesStatus = activeStatuses.includes(entry.status)
      const matchesSearch = !normalized || entry.value.toLowerCase().includes(normalized)
      const matchesAddedBy = addedByFilter === "all" || entry.addedBy === addedByFilter
      const matchesMatchType = isFakeAds || isFakeLocation || isLeaks || isRogueApps || matchTypeFilter === "all" || entry.matchType === matchTypeFilter
      const entryDate = entry.updatedAt ? new Date(entry.updatedAt) : null
      const matchesDate =
        !entryDate || (entryDate >= new Date(dateRange.from) && entryDate <= new Date(dateRange.to))
      const matchesDomainWatchTab =
        !isDomainImpersonation ||
        (isDomainWatchKeywordsTab && (entry.ruleType === "Keyword" || !entry.ruleType)) ||
        (isDomainWatchRegexTab && entry.ruleType === "Regex")
      return matchesStatus && matchesSearch && matchesAddedBy && matchesMatchType && matchesDate && matchesDomainWatchTab
    })
  }, [addedByFilter, dateRange.from, dateRange.to, isDomainImpersonation, isDomainWatchKeywordsTab, isDomainWatchRegexTab, isFakeAds, isFakeLocation, isLeaks, isRogueApps, isVvip, keywordSearch, keywords, matchTypeFilter, statusFilter])

  const filteredProfiles = useMemo(() => {
    if (!isVvip) return []
    const normalized = keywordSearch.trim().toLowerCase()
    const activeStatuses = statusFilter === "all" ? statusOptions : [statusFilter]
    return vvipProfiles.filter((profile) => {
      const matchesStatus = activeStatuses.includes(profile.status)
      const matchesSearch =
        !normalized ||
        profile.name.toLowerCase().includes(normalized) ||
        profile.title.toLowerCase().includes(normalized)
      const profileDate = profile.updatedAt ? new Date(profile.updatedAt) : null
      const matchesDate =
        !profileDate || (profileDate >= new Date(dateRange.from) && profileDate <= new Date(dateRange.to))
      return matchesStatus && matchesSearch && matchesDate
    })
  }, [dateRange.from, dateRange.to, isVvip, keywordSearch, statusFilter, vvipProfiles])

  const totalItems = isVvip ? filteredProfiles.length : filteredKeywords.length
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedKeywords = useMemo(
    () => filteredKeywords.slice(startIndex, endIndex),
    [endIndex, filteredKeywords, startIndex]
  )
  const paginatedProfiles = useMemo(
    () => filteredProfiles.slice(startIndex, endIndex),
    [endIndex, filteredProfiles, startIndex]
  )
  const showIdentifiersLoading = isLoadingIdentifiersData && totalItems === 0
  const startItem = totalItems === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalItems)
  const allPageKeywordsSelected =
    paginatedKeywords.length > 0 && paginatedKeywords.every((entry) => selectedKeywordIds.has(entry.id))
  const somePageKeywordsSelected =
    paginatedKeywords.some((entry) => selectedKeywordIds.has(entry.id)) && !allPageKeywordsSelected

  useEffect(() => {
    setCurrentPage(1)
  }, [
    activeSection,
    resolvedActiveSubsection,
    isVvip,
    isLogos,
    keywordSearch,
    statusFilter,
    addedByFilter,
    matchTypeFilter,
    dateRange.from,
    dateRange.to,
    itemsPerPage,
  ])

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [currentPage, totalPages])

  useEffect(() => {
    if (!searchParams || isLoadingIdentifiersData) return

    const identifierId = searchParams.get("identifierId")?.trim()
    const vvipProfileId = searchParams.get("vvipProfileId")?.trim()
    if (!identifierId && !vvipProfileId) return

    const targetKey = identifierId ? `keyword:${identifierId}` : `vvip:${vvipProfileId}`
    if (lastHandledDeepLink.current === targetKey) return

    if (identifierId) {
      const incidentType = findIncidentTypeForIdentifierId(keywordStore, identifierId)
      if (!incidentType) return
      const nav = resolveSectionNavigationForIncidentType(incidentType)
      if (!nav) return
      lastHandledDeepLink.current = targetKey
      pendingDeepLinkRef.current = { kind: "keyword", id: identifierId }
      setStatusFilter("all")
      setKeywordSearch("")
      setAddedByFilter("all")
      setMatchTypeFilter("all")
      setActiveSection(nav.section)
      setActiveSubsection(nav.subsection)
      return
    }

    if (vvipProfileId && vvipProfiles.some((profile) => profile.id === vvipProfileId)) {
      lastHandledDeepLink.current = targetKey
      pendingDeepLinkRef.current = { kind: "vvip", id: vvipProfileId }
      setStatusFilter("all")
      setKeywordSearch("")
      setActiveSection("VVIP Impersonation")
      setActiveSubsection("VVIP Profiles")
    }
  }, [searchParams, isLoadingIdentifiersData, keywordStore, vvipProfiles])

  useEffect(() => {
    const pending = pendingDeepLinkRef.current
    if (!pending) return

    const list = pending.kind === "vvip" ? filteredProfiles : filteredKeywords
    const index = list.findIndex((item) => item.id === pending.id)
    if (index < 0) return

    pendingDeepLinkRef.current = null
    setCurrentPage(Math.floor(index / itemsPerPage) + 1)
    setHighlightTargetId(pending.id)
  }, [filteredKeywords, filteredProfiles, itemsPerPage])

  useEffect(() => {
    if (!highlightTargetId) return
    const scrollTimeout = window.setTimeout(() => {
      document.getElementById(`identifier-row-${highlightTargetId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      })
    }, 200)
    const clearHighlightTimeout = window.setTimeout(() => setHighlightTargetId(null), 6000)
    return () => {
      window.clearTimeout(scrollTimeout)
      window.clearTimeout(clearHighlightTimeout)
    }
  }, [highlightTargetId, activeSection, resolvedActiveSubsection, currentPage])

  useEffect(() => {
    setSelectedKeywordIds(new Set())
  }, [
    activeSection,
    resolvedActiveSubsection,
    isVvip,
    isLogos,
    keywordSearch,
    statusFilter,
    addedByFilter,
    matchTypeFilter,
    dateRange.from,
    dateRange.to,
    currentPage,
    itemsPerPage,
  ])

  useEffect(() => {
    return () => {
      if (sentimentScanPollTimeoutRef.current) {
        clearTimeout(sentimentScanPollTimeoutRef.current)
      }
    }
  }, [])

  const paginationLabel = isVvip ? "profiles" : isLogos ? "logo variants" : "keywords"

  const openKeywordModal = (entry?: KeywordEntry) => {
    if (entry) {
      if (!canEditIdentifier) return
    } else if (!canAddKeywords) {
      return
    }
    setKeywordFormErrors({})
    setRegexTestSample("")
    setRegexTestResult(null)
    if (!entry && !hasKeywordCreditsRemaining) {
      toast({
        title: "Sentiment keyword limit reached",
        description:
          "No Sentiment Analysis keyword capacity remaining for your subscription. Contact your administrator.",
        variant: "destructive",
      })
      return
    }
    if (entry) {
      setEditingKeywordId(entry.id)
      const orgName = resolveOrgName(entry.organizationId, entry.organization, availableOrganizations, organizations)
      setKeywordForm({
        ...entry,
        organization: orgName,
        matchType: entry.ruleType === "Regex" ? "Exact" : (entry.matchType ?? "Exact"),
      })
    } else {
      setEditingKeywordId(null)
      const defaultRuleType = isDomainWatchRegexTab ? "Regex" : "Keyword"
      const defaultOrg = availableOrganizations.length > 0 ? availableOrganizations[0].name : ""
      setKeywordForm({
        id: "",
        value: "",
        matchType: "Exact",
        frequency: "Daily",
        customTime: "",
        status: isInternalUser ? "Active" : "Under Review",
        keywordType: "Keyword",
        ruleType: defaultRuleType,
        sensitive: false,
        organization: defaultOrg,
        addedBy: isInternalUser ? "System" : "Member",
        resultsBreakdown: undefined,
        legitAppUrl: "",
        hash: "",
        location: "",
      })
    }
    setKeywordBulkInput("")
    setLogoFile(null)
    if (logoPreviewUrl) {
      URL.revokeObjectURL(logoPreviewUrl)
      setLogoPreviewUrl(null)
    }
    setKeywordModalOpen(true)
  }

  const refetchIdentifiers = async (extraOrgId?: string, skipCache?: boolean) => {
    if (fetchAllOrgs) {
      const url = `/cubex/identifiers${skipCache ? `?_t=${Date.now()}` : ""}`
      const res = await apiClient.get<{ identifiersByType?: Record<string, KeywordEntry[]> }>(url)
      if (res.error || !res.data) return
      const byType = (res.data as { identifiersByType?: Record<string, KeywordEntry[]> }).identifiersByType
      const baseEmpty = emptyKeywordStore()
      setKeywordStore(byType && typeof byType === "object" ? mergeByIdentifiers(baseEmpty, byType) : baseEmpty)
      return
    }
    const idsToFetch =
      extraOrgId && isUuidOrgId(extraOrgId) && !orgIdsToFetch.includes(extraOrgId)
        ? [...orgIdsToFetch, extraOrgId]
        : orgIdsToFetch
    if (idsToFetch.length === 0) return
    const baseEmpty = emptyKeywordStore()
    const params = (orgId: string) => {
      const p: Record<string, string> = { organizationId: orgId }
      if (skipCache) p._t = String(Date.now())
      return new URLSearchParams(p).toString()
    }
    const responses = await Promise.all(
      idsToFetch.map((orgId) =>
        apiClient.get<{ identifiersByType?: Record<string, KeywordEntry[]> }>(
          `/cubex/identifiers?${params(orgId)}`
        )
      )
    )
    const merged = responses.reduce<Record<string, KeywordEntry[]>>(
      (acc, res) => {
        if (res.error || !res.data) return acc
        const byType = (res.data as { identifiersByType?: Record<string, KeywordEntry[]> }).identifiersByType
        if (byType && typeof byType === "object") return mergeByIdentifiers(acc, byType)
        return acc
      },
      { ...baseEmpty }
    )
    setKeywordStore(merged)
  }

  const refetchVvipProfiles = async () => {
    if (fetchAllOrgs) {
      const res = await apiClient.get<{ profiles?: VvipProfile[] }>("/cubex/vvip-profiles")
      if (res.error || !res.data) return
      const profiles = (res.data as { profiles?: VvipProfile[] }).profiles
      setVvipProfiles(Array.isArray(profiles) ? profiles : [])
      return
    }
    if (orgIdsToFetch.length === 0) return
    const responses = await Promise.all(
      orgIdsToFetch.map((orgId) =>
        apiClient.get<{ profiles?: VvipProfile[] }>(
          `/cubex/vvip-profiles?${new URLSearchParams({ organizationId: orgId })}`
        )
      )
    )
    const allProfiles = responses.flatMap((res) => {
      if (res.error || !res.data) return []
      const profiles = (res.data as { profiles?: VvipProfile[] }).profiles
      return Array.isArray(profiles) ? profiles : []
    })
    setVvipProfiles(allProfiles)
  }

  const refetchCurrentSection = async () => {
    if (isRefreshingSection) return
    setIsRefreshingSection(true)
    store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
    store.dispatch(clearCacheByPattern({ pattern: "cubex/vvip-profiles" }))
    try {
      if (isVvip) await refetchVvipProfiles()
      else await refetchIdentifiers(undefined, true)
    } finally {
      setIsRefreshingSection(false)
    }
  }

  const saveKeyword = async () => {
    if (editingKeywordId) {
      if (!canEditIdentifier) return
    } else if (!canAddKeywords) {
      return
    }
    setKeywordFormErrors({})
    if (isInternalUser && isSentimentAnalysis) {
      const billingOrg = await keywordCredits.ensureBillingOrg()
      if (billingOrg == null) return
      const billingSub = await keywordCredits.ensureBillingSubscription()
      if (billingSub == null && keywordCredits.needsSubscriptionPick) return
    }
    const bulkValues = keywordBulkInput
      .split(/\r?\n+/)
      .map((value) => value.trim())
      .filter(Boolean)
    const values = editingKeywordId ? [keywordForm.value.trim()] : bulkValues.length ? bulkValues : [keywordForm.value.trim()]
    if (!values[0]) {
      const requiredDesc =
        activeSection === "Data Exposure"
          ? isDataExposureDevProfiles
            ? "Enter a profile URL."
            : "Enter a keyword value."
          : isMaliciousSitesTitles
            ? "Enter a title."
            : isMaliciousSitesPhrases
              ? "Enter a phrase."
              : isMaliciousSitesFavicons
                ? "Enter a hash value."
                : isRogueApps
                  ? "Enter a package ID (e.g. com.brand.official.app)."
                  : isLeaksHostnames
                    ? "Enter a domain."
                    : isLeaksBins
                      ? "Enter a bin number."
                      : isLogos
                        ? "Enter a name for this logo variant."
                        : isDomainWatchRegexTab
                          ? "Enter a regex pattern."
                          : "Enter a keyword value."
      setKeywordFormErrors((prev) => ({ ...prev, value: requiredDesc }))
      toast({ title: "Required field", description: requiredDesc, variant: "destructive" })
      return
    }
    if (keywordForm.frequency === "Custom" && !keywordForm.customTime) {
      setKeywordFormErrors((prev) => ({ ...prev, customTime: "Set a time for custom frequency." }))
      toast({ title: "Custom time required", description: "Set a time for custom frequency.", variant: "destructive" })
      return
    }
    const organizationId = keywordForm.organization
      ? availableOrganizations.find((o) => o.name === keywordForm.organization)?.id
      : availableOrganizations[0]?.id
    if (!organizationId) {
      setKeywordFormErrors((prev) => ({ ...prev, organization: "Select an organization for this entry." }))
      toast({ title: "Organization required", description: "Select an organization for this entry.", variant: "destructive" })
      return
    }
    if (isDomainWatchRegexTab) {
      const regexValidation = validateRegexPattern(values[0])
      if (!regexValidation.valid) {
        setKeywordFormErrors((prev) => ({ ...prev, value: regexValidation.error ?? "" }))
        toast({ title: "Invalid regex", description: regexValidation.error, variant: "destructive" })
        return
      }
      const regexEntries = (keywordStore["impersonated-domains"] ?? []).filter(
        (e) => e.ruleType === "Regex" && e.id !== editingKeywordId
      )
      const normalizedNew = values[0].trim()
      if (regexEntries.some((e) => e.value.trim() === normalizedNew)) {
        const dupError = "This pattern already exists."
        setKeywordFormErrors((prev) => ({ ...prev, value: dupError }))
        toast({ title: "Duplicate pattern", description: dupError, variant: "destructive" })
        return
      }
    }
    const { section, identifierType } = toDbSectionAndType(activeSection, resolvedActiveSubsection)
    const savedLabel =
      activeSection === "Data Exposure"
        ? isDataExposureDevProfiles
          ? "Profile saved"
          : "Keyword saved"
        : isMaliciousSitesTitles
          ? "Title saved"
          : isMaliciousSitesPhrases
            ? "Phrase saved"
            : isMaliciousSitesFavicons
              ? "Favicon saved"
              : isRogueApps
                ? "Package saved"
                : isLeaksHostnames
                  ? "Domain saved"
                  : isLeaksBins
                    ? "Bin saved"
                    : isLogos
                      ? "Logo variant saved"
                      : isDomainImpersonation && keywordForm.ruleType === "Regex"
                        ? "Regex saved"
                        : "Keyword saved"
    const savedDesc =
      activeSection === "Data Exposure"
        ? isDataExposureDevProfiles
          ? "Profile updated."
          : "Keyword updated for this incident type."
        : isMaliciousSitesTitles
          ? "Title updated."
          : isMaliciousSitesPhrases
            ? "Phrase updated."
            : isMaliciousSitesFavicons
              ? "Favicon updated."
              : isRogueApps
                ? "Package updated."
                : isLeaksHostnames
                  ? "Domain updated."
                  : isLeaksBins
                    ? "Bin updated."
                    : isLogos
                      ? "Logo variant updated."
                      : isDomainImpersonation && keywordForm.ruleType === "Regex"
                        ? "Regex pattern updated."
                        : "Keyword updated for this incident type."

    const doSave = async (logoDataUrl?: string) => {
      setIsSavingKeyword(true)
      try {
        const payload = {
          organizationId,
          section,
          identifierType,
          identifierValue: values[0],
          matchType: keywordForm.matchType,
          status: isInternalUser ? keywordForm.status : "Under Review",
          addedByType: (isInternalUser ? keywordForm.addedBy : "Member") as AddedBy,
          frequency: keywordForm.frequency,
          customTime: keywordForm.customTime || undefined,
          location: showsLocationColumn ? keywordForm.location : undefined,
          legitAppUrl: isRogueApps ? keywordForm.legitAppUrl : undefined,
          hash: isLogos ? keywordForm.hash : undefined,
          ruleType: isDomainImpersonation ? keywordForm.ruleType : undefined,
          sensitive: isDomainImpersonation ? keywordForm.sensitive : undefined,
          logoImageUrl: isLogos ? (logoDataUrl ?? keywordForm.imageUrl) : undefined,
          platformConfig: supportsPlatformScanConfig ? keywordForm.scanConfig : undefined,
        }
        let lastError: string | null = null
        if (editingKeywordId) {
          const res = await apiClient.patch<{ identifier?: KeywordEntry }>(
            `/cubex/identifiers/${editingKeywordId}`,
            { ...payload, identifierValue: values[0] }
          )
          if (res.error) lastError = getApiError(res)
          else {
            store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
            await refetchIdentifiers(undefined, true)
          }
        } else {
          const existingNormalized = new Set(
            (keywordStore[activeType] ?? [])
              .filter(
                (e) =>
                  e.id !== editingKeywordId &&
                  normalizeOrgId(e.organizationId) === normalizeOrgId(organizationId)
              )
              .map((e) => (e.value ?? "").trim().toLowerCase())
              .filter(Boolean)
          )
          const trimLower = (v: string) => v.trim().toLowerCase()
          if (values.length === 1) {
            if (existingNormalized.has(trimLower(values[0]))) {
              toast({
                title: "Already exists",
                description: `"${values[0].trim()}" already exists.`,
                variant: "destructive",
              })
              setIsSavingKeyword(false)
              return
            }
          }
          const toAdd =
            values.length > 1
              ? values.filter((v) => !existingNormalized.has(trimLower(v)))
              : values
          const alreadyExistsFromFrontend =
            values.length > 1 ? values.filter((v) => existingNormalized.has(trimLower(v))) : []
          const alreadyExistsFromBackend: string[] = []
          for (let i = 0; i < toAdd.length; i++) {
            const res = await apiClient.post<{ identifier?: unknown; identifierValue?: string }>(
              "/cubex/identifiers",
              { ...payload, identifierValue: toAdd[i] }
            )
            if (res.error) {
              if (
                res.error === "Identifier already exists" &&
                ((res.data as { identifierValue?: string })?.identifierValue ?? toAdd[i])
              ) {
                alreadyExistsFromBackend.push(
                  String((res.data as { identifierValue?: string })?.identifierValue ?? toAdd[i])
                )
              } else {
                lastError = getApiError(res)
              }
            }
          }
          const createdCount = toAdd.length - alreadyExistsFromBackend.length
          if (createdCount > 0) {
            store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
            await refetchIdentifiers(organizationId, true)
            void keywordCredits.reloadCredits({ silent: true })
            void vvipCredits.reloadCredits({ silent: true })
          }
          const allAlreadyExists = [
            ...alreadyExistsFromFrontend.map((v) => v.trim()),
            ...alreadyExistsFromBackend,
          ]
          if (allAlreadyExists.length > 0) {
            const list =
              allAlreadyExists.length <= 5
                ? allAlreadyExists.join(", ")
                : `${allAlreadyExists.slice(0, 5).join(", ")} and ${allAlreadyExists.length - 5} more`
            toast({
              title: "Already exists",
              description: `The following already existed: ${list}`,
              variant: "destructive",
            })
          }
          if (createdCount > 0) {
            toast({ title: savedLabel, description: savedDesc })
          }
        }
        if (lastError) {
          toast({ title: "Save failed", description: lastError, variant: "destructive" })
          setIsSavingKeyword(false)
          return
        }
        setLogoFile(null)
        if (logoPreviewUrl) {
          URL.revokeObjectURL(logoPreviewUrl)
          setLogoPreviewUrl(null)
        }
        if (editingKeywordId) {
          toast({ title: savedLabel, description: savedDesc })
        }
        setTimeout(() => {
          setKeywordModalOpen(false)
        }, 0)
      } finally {
        setIsSavingKeyword(false)
      }
    }

    if (isLogos && logoFile) {
      const reader = new FileReader()
      reader.onload = () => doSave(reader.result as string)
      reader.readAsDataURL(logoFile)
    } else {
      await doSave()
    }
  }

  const requestKeywordDelete = (entry: KeywordEntry) => {
    setDeleteError(null)
    setDeleteTarget({ type: "keyword", id: entry.id, label: entry.value || entry.id })
  }

  const requestBulkKeywordDelete = () => {
    if (selectedKeywordIds.size === 0) return
    setDeleteError(null)
    setDeleteTarget({
      type: "keyword-bulk",
      ids: Array.from(selectedKeywordIds),
      count: selectedKeywordIds.size,
    })
  }

  const requestVvipDelete = (profile: VvipProfile) => {
    setDeleteError(null)
    setDeleteTarget({ type: "vvip", id: profile.id, name: profile.name })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      if (deleteTarget.type === "keyword-bulk") {
        const results = await Promise.all(
          deleteTarget.ids.map(async (id) => {
            const res = await apiClient.delete<{ deleted?: boolean }>(`/cubex/identifiers/${id}`)
            return { id, res }
          })
        )
        const deletedIds = results.filter(({ res }) => !res.error).map(({ id }) => id)
        const failedResults = results.filter(({ res }) => res.error)

        if (deletedIds.length > 0) {
          store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
          setKeywordStore((prev) => ({
            ...prev,
            [activeType]: (prev[activeType] ?? []).filter((e) => !deletedIds.includes(e.id)),
          }))
          setSelectedKeywordIds(new Set())
          void keywordCredits.reloadCredits({ silent: true })
        void vvipCredits.reloadCredits({ silent: true })
        }

        if (failedResults.length === 0) {
          toast({
            title: "Identifiers removed",
            description: `${deletedIds.length} identifier${deletedIds.length === 1 ? "" : "s"} permanently deleted.`,
          })
          setDeleteTarget(null)
        } else if (deletedIds.length > 0) {
          toast({
            title: "Bulk delete partially completed",
            description: `${deletedIds.length} deleted, ${failedResults.length} failed.`,
            variant: "destructive",
          })
          setDeleteTarget(null)
        } else {
          setDeleteError(getApiError(failedResults[0].res))
        }
      } else {
        const url =
          deleteTarget.type === "keyword"
            ? `/cubex/identifiers/${deleteTarget.id}`
            : `/cubex/vvip-profiles/${deleteTarget.id}`
        const res = await apiClient.delete<{ deleted?: boolean }>(url)
        if (res.error) {
          setDeleteError(getApiError(res))
        } else {
          if (deleteTarget.type === "keyword") {
            store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
            setKeywordStore((prev) => ({
              ...prev,
              [activeType]: (prev[activeType] ?? []).filter((e) => e.id !== deleteTarget.id),
            }))
            setSelectedKeywordIds((prev) => {
              const next = new Set(prev)
              next.delete(deleteTarget.id)
              return next
            })
            toast({ title: "Keyword removed", description: "Keyword permanently deleted." })
            void keywordCredits.reloadCredits({ silent: true })
            void vvipCredits.reloadCredits({ silent: true })
          } else {
            setVvipProfiles((prev) => prev.filter((p) => p.id !== deleteTarget.id))
            toast({ title: "Profile removed", description: "VVIP profile permanently deleted." })
          }
          setDeleteTarget(null)
        }
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete")
    } finally {
      setIsDeleting(false)
    }
  }

  const updateKeywordStatus = async (entryId: string, status: KeywordStatus) => {
    const previous = keywordStore[activeType]?.find((e) => e.id === entryId)?.status
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: (prev[activeType] ?? []).map((entry) =>
        entry.id === entryId ? { ...entry, status } : entry,
      ),
    }))
    const res = await apiClient.patch<{ identifier?: KeywordEntry }>(
      `/cubex/identifiers/${entryId}`,
      { status }
    )
    if (res.error) {
      setKeywordStore((prev) => ({
        ...prev,
        [activeType]: (prev[activeType] ?? []).map((entry) =>
          entry.id === entryId && previous !== undefined ? { ...entry, status: previous } : entry,
        ),
      }))
      toast({ title: "Update failed", description: getApiError(res), variant: "destructive" })
    }
  }

  const approveKeyword = async (entryId: string) => {
    const previous = keywordStore[activeType]?.find((e) => e.id === entryId)?.status
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: (prev[activeType] ?? []).map((entry) =>
        entry.id === entryId ? { ...entry, status: "Active" as KeywordStatus } : entry,
      ),
    }))
    const res = await apiClient.patch<{ identifier?: KeywordEntry }>(
      `/cubex/identifiers/${entryId}`,
      { status: "Active" }
    )
    if (res.error) {
      setKeywordStore((prev) => ({
        ...prev,
        [activeType]: (prev[activeType] ?? []).map((entry) =>
          entry.id === entryId && previous !== undefined ? { ...entry, status: previous } : entry,
        ),
      }))
      toast({ title: "Approve failed", description: getApiError(res), variant: "destructive" })
    } else {
      toast({ title: "Keyword approved", description: "Status set to Active." })
    }
  }

  const updateVvipProfileStatus = async (profileId: string, status: KeywordStatus) => {
    const previous = vvipProfiles.find((p) => p.id === profileId)?.status
    setVvipProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, status } : p)),
    )
    const res = await apiClient.patch<{ profile?: VvipProfile }>(
      `/cubex/vvip-profiles/${profileId}`,
      { status }
    )
    if (res.error) {
      setVvipProfiles((prev) =>
        prev.map((p) => (p.id === profileId && previous !== undefined ? { ...p, status: previous } : p)),
      )
      toast({ title: "Update failed", description: getApiError(res), variant: "destructive" })
    }
  }

  const approveVvipProfile = async (profileId: string) => {
    const previous = vvipProfiles.find((p) => p.id === profileId)?.status
    setVvipProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, status: "Active" as KeywordStatus } : p)),
    )
    const res = await apiClient.patch<{ profile?: VvipProfile }>(
      `/cubex/vvip-profiles/${profileId}`,
      { status: "Active" }
    )
    if (res.error) {
      setVvipProfiles((prev) =>
        prev.map((p) => (p.id === profileId && previous !== undefined ? { ...p, status: previous } : p)),
      )
      toast({ title: "Approve failed", description: getApiError(res), variant: "destructive" })
    } else {
      toast({ title: "Profile approved", description: "Status set to Active." })
    }
  }

  const openVvipModal = (profile?: VvipProfile) => {
    if (profile) {
      if (!canEditIdentifier) return
    } else if (!canAddVvip && !(isClientUser && canAddIdentifier)) {
      return
    }
    setVvipFormErrors({})
    if (profile) {
      setEditingVvipId(profile.id)
      const orgId = profile.organizationId ?? (profile as { organization_id?: string }).organization_id
      const resolvedOrg = resolveOrgName(orgId, profile.organization, availableOrganizations, organizations)
      const keywords = Array.isArray(profile.keywords)
        ? profile.keywords
        : [...(profile.nameVariants ?? []), ...(profile.nicknames ?? []), ...(profile.aliases ?? [])]
      setVvipForm({
        name: profile.name,
        title: profile.title,
        email: profile.email ?? "",
        organization: resolvedOrg,
        addedBy: profile.addedBy ?? "Member",
        keywords,
        platforms: profile.platforms ?? [],
        socialProfiles: profile.socialProfiles ?? [],
        images: profile.images ?? [],
        status: profile.status,
      })
    } else {
      setEditingVvipId(null)
      const defaultOrg = availableOrganizations.length > 0 ? availableOrganizations[0].name : ""
      setVvipForm({
        name: "",
        title: "",
        email: "",
        organization: defaultOrg,
        addedBy: isInternalUser ? "System" : "Member",
        keywords: [],
        platforms: [],
        socialProfiles: [],
        images: [],
        status: isInternalUser ? "Active" : "Under Review",
      })
    }
    setVvipModalOpen(true)
  }

  const addVvipKeyword = () => {
    setVvipForm((prev) => ({
      ...prev,
      keywords: [...prev.keywords, { id: `kw-${Date.now()}`, value: "", frequency: "Daily", customTime: "" }],
    }))
  }

  const updateVvipKeyword = (id: string, changes: Partial<VvipKeyword>) => {
    setVvipForm((prev) => ({
      ...prev,
      keywords: prev.keywords.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }))
  }

  const removeVvipKeyword = (id: string) => {
    setVvipForm((prev) => ({
      ...prev,
      keywords: prev.keywords.filter((item) => item.id !== id),
    }))
  }

  const addSocialProfile = () => {
    setVvipForm((prev) => ({
      ...prev,
      socialProfiles: [...prev.socialProfiles, { id: `sp-${Date.now()}`, platform: "", url: "" }],
    }))
  }

  const updateSocialProfile = (id: string, changes: Partial<SocialProfileEntry>) => {
    setVvipForm((prev) => ({
      ...prev,
      socialProfiles: prev.socialProfiles.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }))
  }

  const removeSocialProfile = (id: string) => {
    setVvipForm((prev) => ({
      ...prev,
      socialProfiles: prev.socialProfiles.filter((item) => item.id !== id),
    }))
  }

  const openScanConfig = (type: "keyword" | "vvip", id: string) => {
    setScanConfigTarget({ type, id })
    if (type === "keyword") {
      const keywordList = keywordStore[activeType] ?? []
      const entry = keywordList.find((e) => e.id === id)
      const nextConfig = isSentimentAnalysis ? sanitizeSentimentScanConfig(entry?.scanConfig) : { ...(entry?.scanConfig ?? {}) }
      setScanConfigForm(nextConfig)
    } else {
      const profile = vvipProfiles.find((p) => p.id === id)
      setScanConfigForm(profile?.scanConfig ? { ...profile.scanConfig } : {})
    }
    setScanConfigModalOpen(true)
  }

  const saveScanConfig = async () => {
    if (!scanConfigTarget) return
    setIsSavingScanConfig(true)
    const rawPayload = Object.fromEntries(
      Object.entries(scanConfigForm).filter(([, v]) => v != null && v !== "" && v !== DISABLED_SCAN_FREQUENCY)
    ) as Record<string, string>
    const payload =
      scanConfigTarget.type === "keyword" && isSentimentAnalysis
        ? sanitizeSentimentScanConfig(rawPayload)
        : rawPayload
    try {
      if (scanConfigTarget.type === "keyword") {
        const res = await apiClient.patch<{ identifier?: KeywordEntry; sentimentScan?: { status?: string } }>(
          `/cubex/identifiers/${scanConfigTarget.id}`,
          { platformConfig: payload }
        )
        if (res.error) {
          toast({ title: "Failed to save", description: getApiError(res), variant: "destructive" })
          return
        }
        setKeywordStore((prev) => ({
          ...prev,
          [activeType]: (prev[activeType] ?? []).map((entry) =>
            entry.id === scanConfigTarget.id ? { ...entry, scanConfig: { ...payload } } : entry,
          ),
        }))
      } else {
        const res = await apiClient.patch<{ profile?: VvipProfile }>(
          `/cubex/vvip-profiles/${scanConfigTarget.id}`,
          { platformConfig: payload }
        )
        if (res.error) {
          toast({ title: "Failed to save", description: getApiError(res), variant: "destructive" })
          return
        }
        setVvipProfiles((prev) =>
          prev.map((p) =>
            p.id === scanConfigTarget.id ? { ...p, scanConfig: { ...payload } } : p,
          )
        )
      }
      setScanConfigModalOpen(false)
      setScanConfigTarget(null)
      toast({
        title: "Scan configuration saved",
        description:
          scanConfigTarget.type === "keyword" && isSentimentAnalysis
            ? "Sentiment scan schedule was updated and queued."
            : "Platform scan frequencies updated for this record.",
      })
    } finally {
      setIsSavingScanConfig(false)
    }
  }

  const clearSentimentScanPoll = () => {
    if (sentimentScanPollTimeoutRef.current) {
      clearTimeout(sentimentScanPollTimeoutRef.current)
      sentimentScanPollTimeoutRef.current = null
    }
  }

  const loadSentimentScanHistory = async (identifierId: string) => {
    setIsLoadingSentimentScanHistory(true)
    setSentimentScanHistoryError(null)
    try {
      const params = new URLSearchParams({
        identifierId,
        page: "1",
        limit: "5",
        _t: String(Date.now()),
      })
      const res = await apiClient.get<{
        data?: SentimentScanHistoryItem[]
        total?: number
        page?: number
        limit?: number
      }>(`/social-media/sentiment-posts/scan-runs?${params.toString()}`, undefined, true)
      if (res.error) {
        throw new Error(getApiError(res))
      }
      setSentimentScanHistory(Array.isArray(res.data?.data) ? res.data.data : [])
    } catch (error) {
      setSentimentScanHistory([])
      setSentimentScanHistoryError(error instanceof Error ? error.message : "Could not load scan history.")
    } finally {
      setIsLoadingSentimentScanHistory(false)
    }
  }

  const pollSentimentScanStatus = (scanRunId: string, identifierId: string) => {
    clearSentimentScanPoll()
    sentimentScanPollTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await apiClient.get<SentimentScanRunResponse>(
          `/social-media/sentiment-posts/scan-runs/${scanRunId}?_t=${Date.now()}`,
          undefined,
          true,
        )
        if (res.error || !res.data) {
          throw new Error(res.error ? getApiError(res) : "Could not load scan status.")
        }
        setActiveSentimentScan(res.data)
        if (res.data.status === "running") {
          pollSentimentScanStatus(scanRunId, identifierId)
          return
        }

        clearSentimentScanPoll()
        setScanningSentimentKeywordId(null)
        store.dispatch(clearCacheByPattern({ pattern: "social-media/sentiment-posts" }))
        void loadSentimentScanHistory(identifierId)
        toast({
          title: res.data.status === "completed" ? "Sentiment scan completed" : "Sentiment scan failed",
          description:
            res.data.status === "completed"
              ? `${res.data.created ?? 0} new findings, ${res.data.duplicates ?? 0} duplicates, ${res.data.failed ?? 0} failed.`
              : res.data.errorMessage || "The scan failed. Please check scan history for details.",
          variant: res.data.status === "failed" ? "destructive" : undefined,
        })
      } catch (error) {
        clearSentimentScanPoll()
        setScanningSentimentKeywordId(null)
        toast({
          title: "Scan status unavailable",
          description: error instanceof Error ? error.message : "Could not poll the running sentiment scan.",
          variant: "destructive",
        })
      }
    }, 5000)
  }

  const openSentimentScanDialog = (entry: KeywordEntry) => {
    clearSentimentScanPoll()
    setSentimentScanTarget(entry)
    setSentimentScanPlatforms([...SENTIMENT_SCAN_PLATFORMS.map((platform) => platform.id)])
    setSentimentScanLookbackDays("30")
    setActiveSentimentScan(null)
    setSentimentScanModalOpen(true)
    void loadSentimentScanHistory(entry.id)
  }

  const toggleSentimentScanPlatform = (platform: SentimentManualScanPlatform, checked: boolean) => {
    setSentimentScanPlatforms((prev) => {
      if (checked) return prev.includes(platform) ? prev : [...prev, platform]
      return prev.filter((item) => item !== platform)
    })
  }

  const runSentimentScan = async () => {
    if (!sentimentScanTarget || scanningSentimentKeywordId) return
    if (sentimentScanPlatforms.length === 0) {
      toast({ title: "Select a platform", description: "Choose at least one platform to scan.", variant: "destructive" })
      return
    }
    const lookbackDays = Number(sentimentScanLookbackDays)
    if (!Number.isInteger(lookbackDays) || lookbackDays < 1 || lookbackDays > 30) {
      toast({ title: "Invalid lookback period", description: "Lookback days must be between 1 and 30.", variant: "destructive" })
      return
    }

    setScanningSentimentKeywordId(sentimentScanTarget.id)
    try {
      const res = await apiClient.post<SentimentScanRunResponse>(
        "/social-media/sentiment-posts/scan",
        {
          identifierId: sentimentScanTarget.id,
          platforms: sentimentScanPlatforms,
          lookbackDays,
        },
        undefined,
        true,
      )
      if (res.error) {
        toast({ title: "Sentiment scan failed", description: getApiError(res), variant: "destructive" })
        setScanningSentimentKeywordId(null)
        return
      }

      if (!res.data?.scanRunId) {
        toast({ title: "Sentiment scan failed", description: "Backend did not return a scan run ID.", variant: "destructive" })
        setScanningSentimentKeywordId(null)
        return
      }

      setActiveSentimentScan(res.data)
      toast({
        title: "Sentiment scan started",
        description: `Scanning ${sentimentScanPlatforms.map(formatSentimentScanPlatform).join(", ")} for the last ${lookbackDays} day${lookbackDays === 1 ? "" : "s"}.`,
      })
      pollSentimentScanStatus(res.data.scanRunId, sentimentScanTarget.id)
    } catch (error) {
      setScanningSentimentKeywordId(null)
      toast({
        title: "Sentiment scan failed",
        description: error instanceof Error ? error.message : "Could not start sentiment scan.",
        variant: "destructive",
      })
    }
  }

  const saveVvipProfile = async () => {
    setVvipFormErrors({})
    setIsSavingVvipProfile(true)
    if (isInternalUser) {
      const billingOrg = await vvipCredits.ensureBillingOrg()
      if (billingOrg == null) {
        setIsSavingVvipProfile(false)
        return
      }
      const billingSub = await vvipCredits.ensureBillingSubscription()
      if (billingSub == null && vvipCredits.needsSubscriptionPick) {
        setIsSavingVvipProfile(false)
        return
      }
    }
    if (!vvipForm.name.trim() || !vvipForm.title.trim()) {
      const errs: Record<string, string> = {}
      if (!vvipForm.name.trim()) errs.name = "Name is required."
      if (!vvipForm.title.trim()) errs.title = "Position is required."
      setVvipFormErrors(errs)
      toast({ title: "Missing fields", description: "Name and position are required.", variant: "destructive" })
      setIsSavingVvipProfile(false)
      return
    }
    const emailTrimmed = vvipForm.email.trim()
    if (emailTrimmed && !isValidEmail(emailTrimmed)) {
      setVvipFormErrors((prev) => ({ ...prev, email: "Please enter a valid email address." }))
      toast({ title: "Invalid email", description: "Please enter a valid email address.", variant: "destructive" })
      setIsSavingVvipProfile(false)
      return
    }
    if (vvipForm.keywords.some((keyword) => keyword.frequency === "Custom" && !keyword.customTime)) {
      toast({ title: "Custom time required", description: "Set a time for each custom frequency.", variant: "destructive" })
      setIsSavingVvipProfile(false)
      return
    }
    if (vvipForm.images.length === 0) {
      toast({ title: "Picture required", description: "Add at least one profile image.", variant: "destructive" })
      setIsSavingVvipProfile(false)
      return
    }
    const organizationId = vvipForm.organization
      ? availableOrganizations.find((o) => o.name === vvipForm.organization)?.id
      : availableOrganizations[0]?.id
    if (!organizationId) {
      setVvipFormErrors((prev) => ({ ...prev, organization: "Select an organization for this profile." }))
      toast({ title: "Organization required", description: "Select an organization for this profile.", variant: "destructive" })
      setIsSavingVvipProfile(false)
      return
    }
    const imageItems = vvipForm.images
    const existingUrls = imageItems.filter((x): x is string => typeof x === "string" && isImageUrl(x))
    const filesToUpload = imageItems.filter((x): x is File => x instanceof File)
    let imageUrls: string[] = [...existingUrls]
    if (filesToUpload.length > 0) {
      const token = getAuthToken()
      if (!token) {
        toast({ title: "Error", description: "Not authenticated.", variant: "destructive" })
        setIsSavingVvipProfile(false)
        return
      }
      const formData = new FormData()
      filesToUpload.forEach((f) => formData.append("files", f))
      try {
        const uploadRes = await fetch("/api/upload/screenshot", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        })
        const uploadData = await uploadRes.json().catch(() => ({}))
        if (!uploadRes.ok || !Array.isArray(uploadData?.urls)) {
          const msg = uploadData?.error ?? "Failed to upload images."
          toast({ title: "Upload failed", description: msg, variant: "destructive" })
          setIsSavingVvipProfile(false)
          return
        }
        imageUrls = [...existingUrls, ...uploadData.urls]
      } catch (err) {
        toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Failed to upload images.", variant: "destructive" })
        setIsSavingVvipProfile(false)
        return
      }
    }

    const payload = {
      organizationId,
      name: vvipForm.name.trim(),
      title: vvipForm.title.trim() || null,
      email: vvipForm.email.trim() || null,
      addedByType: isInternalUser ? vvipForm.addedBy : "Member",
      status: isInternalUser ? vvipForm.status : "Under Review",
      keywords: vvipForm.keywords.filter((item) => item.value.trim()),
      platforms: vvipForm.platforms,
      socialProfiles: vvipForm.socialProfiles.filter((item) => item.platform.trim() || item.url.trim()),
      images: imageUrls,
      platformConfig: vvipProfiles.find((p) => p.id === editingVvipId)?.scanConfig ?? {},
    }
    if (editingVvipId) {
      const res = await apiClient.patch<{ profile?: VvipProfile }>(
        `/cubex/vvip-profiles/${editingVvipId}`,
        { ...payload, organizationId: undefined }
      )
      if (res.error) {
        toastApiError(res, "Save failed", { organizationName: vvipCredits.billingOrgDisplayName })
        setIsSavingVvipProfile(false)
        return
      }
      store.dispatch(clearCacheByPattern({ pattern: "cubex/vvip-profiles" }))
      await refetchVvipProfiles()
    } else {
      const res = await apiClient.post<{ profile?: VvipProfile }>("/cubex/vvip-profiles", payload)
      if (res.error) {
        toastApiError(res, "Save failed", { organizationName: vvipCredits.billingOrgDisplayName })
        setIsSavingVvipProfile(false)
        return
      }
      store.dispatch(clearCacheByPattern({ pattern: "cubex/vvip-profiles" }))
      await refetchVvipProfiles()
    }
    setIsSavingVvipProfile(false)
    setVvipModalOpen(false)
    toast({ title: "VVIP profile saved", description: "Profile updated for VVIP monitoring." })
  }

  const generationTargetOrganization = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return findOrganizationBySelectedId(organizations, selectedOrganizations[0]) ?? availableOrganizations[0]
    }
    if (selectedOrganizationId) {
      return organizations.find((org) => org.id === selectedOrganizationId) ?? availableOrganizations[0]
    }
    return availableOrganizations[0]
  }, [availableOrganizations, organizations, selectedOrganizationId, selectedOrganizations])

  const leakScanOrgIds = useMemo(
    () => getOrgIdsToFetch(organizations, selectedOrganizations),
    [organizations, selectedOrganizations],
  )
  const infostealerScanOrgId = leakScanOrgIds[0] ?? null
  const breachScanOrg = useMemo(() => {
    if (selectedOrganizations.length !== 1) return null
    return findOrganizationBySelectedId(organizations, selectedOrganizations[0]) ?? null
  }, [organizations, selectedOrganizations])
  const breachScanOrgId = breachScanOrg?.id ?? null
  const canStartInfostealerScan = canRescanLeaks && infostealerScanOrgId != null
  const canStartBreachScan = canRescanLeaks && breachScanOrgId != null

  const handleInfostealerScan = useCallback(async () => {
    if (!infostealerScanOrgId || isInfostealerScanning) return

    setIsInfostealerScanning(true)
    setInfostealerScanStatus("Starting infostealer scan...")

    try {
      const result = await infostealerService.populateLogs(infostealerScanOrgId)
      const orgName =
        organizations.find((org) => org.id === infostealerScanOrgId)?.name || infostealerScanOrgId
      const jobId = result.jobId

      if (jobId) {
        toast({ title: "Infostealer scan started", description: "Populating infostealer logs…" })
        const start = Date.now()
        let pollResult: "done" | "failed" | "timeout" | "error" = "timeout"
        let consecutiveErrors = 0

        while (Date.now() - start < LEAK_SCAN_MAX_POLL_MS) {
          const res = await infostealerService.getPopulateStatus(jobId)
          const data = res.data as
            | {
                status?: string
                data?: { status?: string }
                total?: number
                employees?: number
                thirdParty?: number
                customers?: number
                progress?: number
              }
            | undefined
          const status = data?.status ?? data?.data?.status

          if (data?.progress != null && data.progress >= 0 && data.progress <= 100) {
            setInfostealerScanStatus(`Populating… ${data.progress}%`)
          } else if (
            data &&
            (data.total != null || data.employees != null || data.thirdParty != null || data.customers != null)
          ) {
            const total = data.total
            const employees = data.employees ?? 0
            const thirdParty = data.thirdParty ?? 0
            const customers = data.customers ?? 0
            setInfostealerScanStatus(
              total != null
                ? `Populating… ${total} record${total !== 1 ? "s" : ""} (Employees: ${employees}, Third party: ${thirdParty}, Customers: ${customers})`
                : `Populating… Employees: ${employees}, Third party: ${thirdParty}, Customers: ${customers}`,
            )
          } else {
            setInfostealerScanStatus("Populating infostealer logs…")
          }

          if (res.status === 404) {
            pollResult = "done"
            break
          }
          if (res.error && res.status !== 404) {
            consecutiveErrors += 1
            if (consecutiveErrors >= LEAK_SCAN_MAX_CONSECUTIVE_ERRORS) {
              pollResult = "error"
              break
            }
            await new Promise((resolve) => setTimeout(resolve, LEAK_SCAN_POLL_INTERVAL_MS))
            continue
          }
          consecutiveErrors = 0

          if (status === "finished") {
            pollResult = "done"
            break
          }
          if (status === "failed") {
            pollResult = "failed"
            break
          }
          if (status && status !== "running") {
            pollResult = "done"
            break
          }
          await new Promise((resolve) => setTimeout(resolve, LEAK_SCAN_POLL_INTERVAL_MS))
        }

        store.dispatch(clearCacheByPattern({ pattern: "/info-stealer" }))
        store.dispatch(clearCacheByPattern({ pattern: "/cubex/info-stealer/groups" }))

        if (pollResult === "done") {
          toast({ title: "Infostealer scan complete", description: `Data updated for ${orgName}.` })
        } else if (pollResult === "failed") {
          toast({
            title: "Infostealer scan failed",
            description: "Population job failed.",
            variant: "destructive",
          })
        } else if (pollResult === "error") {
          toast({
            title: "Infostealer status check failed",
            description: "Could not verify job status. Data may still be updating.",
            variant: "destructive",
          })
        } else {
          toast({
            title: "Infostealer scan taking longer",
            description: "Data may still be updating in the background.",
          })
        }
      } else {
        const message =
          result.message?.replace(
            new RegExp(`organization ${result.org_id ?? ""}`, "gi"),
            `organization ${orgName}`,
          ) ??
          `Population process started for organization ${orgName}. This may take several minutes.`
        toast({ title: "Infostealer scan started", description: message })
      }
    } catch (error) {
      console.error("Failed to populate infostealer logs:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to populate logs",
        variant: "destructive",
      })
    } finally {
      setIsInfostealerScanning(false)
      setInfostealerScanStatus(null)
    }
  }, [infostealerScanOrgId, isInfostealerScanning, organizations, toast])

  const handleBreachCredentialsScan = useCallback(async () => {
    if (!breachScanOrgId || isBreachScanning) return

    setIsBreachScanning(true)
    setBreachScanStatus("Starting sync...")

    try {
      const result = await breachService.startSync(breachScanOrgId)
      const jobId = result.jobId
      const orgLabel = breachScanOrg?.name || breachScanOrgId

      if (!jobId) {
        toast({
          title: "Breached credentials scan started",
          description:
            result.message ?? `Breach sync started for ${orgLabel}. Records may update shortly.`,
        })
        store.dispatch(clearCacheByPattern({ pattern: "/breaches" }))
        return
      }

      toast({
        title: "Breached credentials scan started",
        description: `Syncing breached credentials for ${orgLabel}.`,
      })

      const start = Date.now()
      let pollResult: "done" | "failed" | "timeout" | "error" = "timeout"
      let consecutiveErrors = 0
      let failureMessage: string | null = null

      while (Date.now() - start < LEAK_SCAN_MAX_POLL_MS) {
        const res = await breachService.getSyncStatus(jobId)
        const job = res.data?.job
        const status = String(job?.status ?? "").toLowerCase()
        const metadata = job?.metadata

        if (metadata?.savedBreaches != null || metadata?.totalBreaches != null) {
          const saved = metadata.savedBreaches ?? 0
          const total = metadata.totalBreaches ?? 0
          setBreachScanStatus(`Syncing... saved ${saved} of ${total} breach records`)
        } else {
          setBreachScanStatus("Syncing breached credentials...")
        }

        if (res.error) {
          consecutiveErrors += 1
          if (consecutiveErrors >= LEAK_SCAN_MAX_CONSECUTIVE_ERRORS) {
            failureMessage = res.error
            pollResult = "error"
            break
          }
          await new Promise((resolve) => setTimeout(resolve, LEAK_SCAN_POLL_INTERVAL_MS))
          continue
        }

        consecutiveErrors = 0

        if (status === "failed" || status === "error" || status === "cancelled") {
          failureMessage = job?.error ?? "Breach sync failed."
          pollResult = "failed"
          break
        }

        if (status && !["pending", "queued", "running", "processing"].includes(status)) {
          pollResult = "done"
          break
        }

        await new Promise((resolve) => setTimeout(resolve, LEAK_SCAN_POLL_INTERVAL_MS))
      }

      store.dispatch(clearCacheByPattern({ pattern: "/breaches" }))

      if (pollResult === "done") {
        toast({
          title: "Breached credentials scan complete",
          description: `Breached credentials updated for ${orgLabel}.`,
        })
      } else if (pollResult === "failed") {
        toast({
          title: "Breached credentials scan failed",
          description: failureMessage ?? "Breach sync failed.",
          variant: "destructive",
        })
      } else if (pollResult === "error") {
        toast({
          title: "Breached credentials status check failed",
          description: failureMessage ?? "Could not verify sync status. Data may still be updating.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Breached credentials scan taking longer",
          description: "Sync is still running in the background.",
        })
      }
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to refresh breached credentials",
        variant: "destructive",
      })
    } finally {
      setIsBreachScanning(false)
      setBreachScanStatus(null)
    }
  }, [breachScanOrg?.name, breachScanOrgId, isBreachScanning, toast])

  const handleGenerateIdentifiers = async () => {
    if (isGeneratingIdentifiers) return
    if (!canAddKeywords) return
    if (!hasKeywordCreditsRemaining) {
      toast({
        title: "Sentiment keyword limit reached",
        description: "No Sentiment Analysis keyword capacity remaining for this subscription.",
        variant: "destructive",
      })
      return
    }

    const targetOrg = generationTargetOrganization
    if (!targetOrg) {
      toast({
        title: "Organization required",
        description: "Select an organization before generating identifiers.",
        variant: "destructive",
      })
      return
    }
    if (!targetOrg.name?.trim() || !targetOrg.primaryDomain?.trim()) {
      toast({
        title: "Missing organization data",
        description: "The selected organization must have a domain before generation can run.",
        variant: "destructive",
      })
      return
    }

    setIsGeneratingIdentifiers(true)
    try {
      let countryName = ""
      if (typeof targetOrg.numericId === "number" && Number.isFinite(targetOrg.numericId)) {
        const orgDetailRes = await apiClient.get<{
          country?: string | string[]
          countries?: string[]
        }>(`/organizations/${targetOrg.numericId}`)
        if (!orgDetailRes.error && orgDetailRes.data) {
          const detail = orgDetailRes.data
          const countryValues = Array.isArray(detail.country)
            ? detail.country
            : (detail.countries || (detail.country ? [detail.country] : []))
          countryName = countryValues
            .map((value) => String(value).trim())
            .find(Boolean) ?? ""
        }
      }

      const generatedRes = await apiClient.post<{ generated?: GeneratedIdentifiersAiResponse }>(
        "/cubex/identifiers/generate",
        {
          brandName: targetOrg.name.trim(),
          domain: targetOrg.primaryDomain.trim(),
          industry: targetOrg.industry && targetOrg.industry !== "Unknown" ? targetOrg.industry : "",
          country: countryName,
          localBrandName: "",
        }
      )

      if (generatedRes.error || !generatedRes.data?.generated) {
        toast({
          title: "Generation failed",
          description: getApiError(generatedRes),
          variant: "destructive",
        })
        return
      }

      const generated = generatedRes.data.generated
      const generatedSeeds: GeneratedIdentifierSeed[] = []
      const pushSeed = (
        sectionLabel: string,
        subsection: string,
        rawValue: string,
        extra?: Pick<GeneratedIdentifierSeed, "location" | "ruleType">
      ) => {
        const value = rawValue.trim()
        if (!value) return
        const { section, identifierType } = toDbSectionAndType(sectionLabel, subsection)
        generatedSeeds.push({
          section,
          identifierType,
          value,
          location: extra?.location,
          ruleType: extra?.ruleType,
        })
      }

      generated["Domain Watch"]["Keywords"].forEach((value) =>
        pushSeed("Domain Watch", "Keywords", value, { ruleType: "Keyword" })
      )
      generated["Domain Watch"]["Regex Patterns"].forEach((value) =>
        pushSeed("Domain Watch", "Regex Patterns", value, { ruleType: "Regex" })
      )
      generated["Brand Impersonation"].forEach((value) =>
        pushSeed("Brand Impersonation", "Keywords", value)
      )
      generated["Data Exposure"]["Documents"].forEach((value) =>
        pushSeed("Data Exposure", "Documents", value)
      )
      generated["Data Exposure"]["Tokens"].forEach((value) =>
        pushSeed("Data Exposure", "Tokens", value)
      )
      generated["Data Exposure"]["Dev Profiles"].forEach((value) =>
        pushSeed("Data Exposure", "Dev Profiles", value)
      )
      generated["Data Exposure"]["Repos"].forEach((value) =>
        pushSeed("Data Exposure", "Repos", value)
      )
      generated["Data Exposure"]["Pastes"].forEach((value) =>
        pushSeed("Data Exposure", "Pastes", value)
      )
      generated["Malicious Sites"]["Titles"].forEach((value) =>
        pushSeed("Malicious Sites", "Titles", value)
      )
      generated["Malicious Sites"]["Phrases"].forEach((value) =>
        pushSeed("Malicious Sites", "Phrases", value)
      )
      generated["Fake Ads"]["Fake Social Ads"].forEach((value) =>
        pushSeed("Fake Ads", "Fake Social Ads", value)
      )
      generated["Fake Ads"]["Fake Google Ads"].forEach(([value, location]) =>
        pushSeed("Fake Ads", "Fake Google Ads", value, { location })
      )
      generated["Fake Hiring"].keywords.forEach((value) =>
        pushSeed("Fake Hiring", "Keywords", value)
      )
      generated["Rogue Apps"]["Package IDs"].forEach((value) =>
        pushSeed("Rogue Apps", "Package IDs", value)
      )
      generated["Lead Generation"]["Keywords"].forEach((value) =>
        pushSeed("Lead Generation", "Keywords", value)
      )
      generated["Fake Location"]["Keywords"].forEach((value) =>
        pushSeed("Fake Location", "Keywords", value)
      )
      generated["Malware"]["Keywords"].forEach((value) =>
        pushSeed("Malware", "Keywords", value)
      )
      generated["Sentiment Analysis"].keywords.forEach((value) =>
        pushSeed("Sentiment Analysis", "Keywords", value)
      )

      const uniqueSeeds = generatedSeeds.filter((seed, index, arr) => {
        const key = `${seed.section}::${seed.identifierType}::${seed.value.trim().toLowerCase()}`
        return arr.findIndex(
          (item) =>
            `${item.section}::${item.identifierType}::${item.value.trim().toLowerCase()}` === key
        ) === index
      })

      const defaultStatus: KeywordStatus = isInternalUser ? "Active" : "Under Review"
      const defaultAddedBy: AddedBy = isInternalUser ? "System" : "Member"
      let addedCount = 0
      let duplicateCount = 0
      let failedCount = 0
      const duplicateExamples: string[] = []

      for (const seed of uniqueSeeds) {
        const res = await apiClient.post<{ identifier?: unknown; identifierValue?: string }>(
          "/cubex/identifiers",
          {
            organizationId: targetOrg.id,
            section: seed.section,
            identifierType: seed.identifierType,
            identifierValue: seed.value,
            matchType: "Exact",
            status: defaultStatus,
            addedByType: defaultAddedBy,
            frequency: "Daily",
            location: seed.location,
            ruleType: seed.ruleType,
          }
        )
        const isDuplicate =
          (res as { status?: number }).status === 409 || res.error === "Identifier already exists"
        if (isDuplicate) {
          duplicateCount += 1
          if (duplicateExamples.length < 5) {
            duplicateExamples.push(seed.location ? `${seed.value} (${seed.location})` : seed.value)
          }
        } else if (res.error) {
          failedCount += 1
        } else {
          addedCount += 1
        }
      }

      const existingVvipNames = new Set(
        vvipProfiles
          .filter((profile) => normalizeOrgId(profile.organizationId) === normalizeOrgId(targetOrg.id))
          .map((profile) => profile.name.trim().toLowerCase())
          .filter(Boolean)
      )
      const seenGeneratedVvip = new Set<string>()

      for (const exec of generated["VVIP Impersonation"]) {
        const fullName = exec.full_name.trim()
        if (!fullName) continue
        const key = fullName.toLowerCase()
        if (existingVvipNames.has(key) || seenGeneratedVvip.has(key)) {
          duplicateCount += 1
          if (duplicateExamples.length < 5) duplicateExamples.push(`VVIP: ${fullName}`)
          continue
        }
        seenGeneratedVvip.add(key)

        const keywords = exec.keywords
          .map((value, index) => ({ id: `gen-${index}`, value: value.trim(), frequency: "Daily" as ScanFrequency }))
          .filter((item) => item.value)

        const res = await apiClient.post<{ profile?: VvipProfile }>("/cubex/vvip-profiles", {
          organizationId: targetOrg.id,
          name: fullName,
          title: exec.position.trim() || null,
          email: null,
          addedByType: defaultAddedBy,
          status: defaultStatus,
          keywords,
          platforms: [],
          socialProfiles: [],
          images: [],
          platformConfig: {},
        })
        if (res.error) {
          failedCount += 1
        } else {
          addedCount += 1
        }
      }

      if (addedCount === 0 && duplicateCount === 0 && failedCount === 0) {
        toast({
          title: "No identifiers generated",
          description: `OpenAI did not return any identifiers for ${targetOrg.name}.`,
          variant: "destructive",
        })
        return
      }

      if (addedCount > 0) {
        store.dispatch(clearCacheByPattern({ pattern: "cubex/identifiers" }))
        store.dispatch(clearCacheByPattern({ pattern: "cubex/vvip-profiles" }))
        await Promise.all([
          refetchIdentifiers(targetOrg.id, true),
          refetchVvipProfiles(),
        ])
        void keywordCredits.reloadCredits({ silent: true })
        void vvipCredits.reloadCredits({ silent: true })
      }

      const duplicateSuffix =
        duplicateExamples.length > 0
          ? ` Examples skipped: ${duplicateExamples.join(", ")}.`
          : ""

      if (failedCount > 0) {
        toast({
          title: "Generation completed with issues",
          description: `Added ${addedCount}, skipped ${duplicateCount} duplicates, failed ${failedCount}.${duplicateSuffix}`,
          variant: "destructive",
        })
      } else if (duplicateCount > 0) {
        toast({
          title: "Generation completed",
          description: `Added ${addedCount}, skipped ${duplicateCount} duplicates.${duplicateSuffix}`,
        })
      } else {
        toast({
          title: "Identifiers generated",
          description: `Added ${addedCount} generated identifiers for ${targetOrg.name}.`,
        })
      }
    } catch (error) {
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Failed to generate identifiers.",
        variant: "destructive",
      })
    } finally {
      setIsGeneratingIdentifiers(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-balance">Identifiers</h1>
          <p className="text-sm text-muted-foreground">Configure detection keywords per incident type.</p>
        </div>
        {isInternalUser && canAddKeywords && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-block">
                <Button
                  className="shrink-0"
                  onClick={handleGenerateIdentifiers}
                  disabled={isGeneratingIdentifiers || !hasKeywordCreditsRemaining}
                >
                  {isGeneratingIdentifiers ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Scan className="mr-2 h-4 w-4" />
                  )}
                  Generate Identifiers
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {hasKeywordCreditsRemaining
                ? "Generate identifier suggestions from organization context (Sentiment Analysis rows use the sentiment keyword pool when saved)."
                : "No Sentiment Analysis keyword capacity remaining for this subscription."}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <IdentifiersSidebar
          sections={identifierSections}
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
          sectionStatusByLabel={sectionStatusByLabel}
        />

        {isWhitelisting ? (
          <WhitelistingPanel
            organizations={organizations}
            availableOrganizations={availableOrganizations}
            selectedOrganizations={selectedOrganizations}
            isInternalUser={isInternalUser}
            isProfileResolved={isProfileResolved}
          />
        ) : (
        <Card className="border-border/70 bg-card/70 h-full flex flex-col">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-2xl">
                  {isHostnameQueriesTab ? "Hostname Queries" : isLeaks ? "Leaks" : activeConfig.label}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {isHostnameQueriesTab
                    ? "Create and manage hostname discovery queries. Results flow to Workspace → Domain Watch for review."
                    : activeConfig.description}
                </p>
                {isSentimentAnalysis && (isInternalUser || isClientUser) ? (
                  <p className="mt-2 text-xs text-muted-foreground tabular-nums" aria-live="polite">
                    {keywordCreditsLoading ? (
                      "Sentiment keywords credits…"
                    ) : keywordCredits.needsHeaderOrgPick && keywordCredits.billingOrgNumericId == null ? (
                      "Select one organization for sentiment keyword credits"
                    ) : keywordCreditSummary != null ? (
                      <>
                        Sentiment keywords credits remaining
                        {keywordCredits.billingOrgDisplayName ? (
                          <span className="text-muted-foreground"> ({keywordCredits.billingOrgDisplayName})</span>
                        ) : null}
                        :{" "}
                        <span
                          className={
                            !keywordCreditSummary.unlimited && keywordCreditSummary.remaining <= 0
                              ? "font-medium text-destructive"
                              : "font-medium text-foreground"
                          }
                        >
                          {keywordCreditSummary.remaining}
                        </span>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {isLeaks && canRescanLeaks && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      type="button"
                      disabled={!canStartInfostealerScan || isInfostealerScanning}
                      onClick={handleInfostealerScan}
                    >
                      {isInfostealerScanning ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Scan className="mr-2 h-4 w-4" />
                      )}
                      {isInfostealerScanning ? "Scanning…" : "Run Infostealer Scan"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-transparent"
                      type="button"
                      disabled={!canStartBreachScan || isBreachScanning}
                      onClick={handleBreachCredentialsScan}
                    >
                      {isBreachScanning ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Scan className="mr-2 h-4 w-4" />
                      )}
                      {isBreachScanning ? "Scanning…" : "Run Breached Credentials Scan"}
                    </Button>
                  </>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={refetchCurrentSection}
                      disabled={isRefreshingSection}
                      aria-label="Refresh this section"
                    >
                      {isRefreshingSection ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <RefreshCw className="h-4 w-4" aria-hidden />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Refresh this section</TooltipContent>
                </Tooltip>
                {canEditIdentifiers && (
                  <>
                    <span className="text-xs text-muted-foreground">Active</span>
                    <Switch
                      checked
                      disabled
                      aria-label="Section active (backend not connected)"
                    />
                  </>
                )}
              </div>
            </div>
            {isLeaks && canRescanLeaks && (
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {isInfostealerScanning
                  ? infostealerScanStatus ?? "Running infostealer scan..."
                  : isBreachScanning
                    ? breachScanStatus ?? "Running breached credentials scan..."
                    : !canStartBreachScan
                      ? "Select exactly one organization to run a breached credentials scan. Infostealer scan uses the first selected organization."
                      : "Scans sync the latest leak data for the selected organization."}
              </p>
            )}
            
            {/* Subsection Tabs */}
            {availableSubsections.length > 0 && (
              <div className="flex items-center gap-2">
                <Tabs value={resolvedActiveSubsection} onValueChange={setActiveSubsection} className="cubex-section-tabs">
                  <TabsList className="flex flex-wrap">
                    {availableSubsections.map((subsection) => (
                      <TabsTrigger key={subsection} value={subsection}>
                        {subsection}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
            )}
            
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="text-muted-foreground">Frequency guidance</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="rounded-full border border-border/70 px-2 py-0.5 text-muted-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    aria-label="Frequency guidance"
                  >
                    i
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" align="center" sideOffset={8} className="max-w-[280px]">
                  {isHostnameQueriesTab
                    ? "Scan frequency defines how often hostname discovery queries run. Use every hour for critical coverage, daily or weekly for routine monitoring, and monthly for lighter checks."
                    : "Scan frequency defines how often identifiers are checked. Use every hour for critical coverage, daily or weekly for routine monitoring, monthly for lighter checks, and custom for precision timing."}
                </TooltipContent>
              </Tooltip>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 flex-1 min-h-0 flex flex-col">
            {isHostnameQueriesTab ? (
              <HostnameQueriesPanel
                organizations={organizations}
                availableOrganizations={availableOrganizations}
                canEdit={canEditIdentifiers}
              />
            ) : (
            <>
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <Input
                placeholder="Search..."
                value={keywordSearch}
                onChange={(e) => setKeywordSearch(e.target.value)}
                className="h-9 w-48 max-w-full"
              />
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as KeywordStatus | "all")}>
                <SelectTrigger className="h-9 w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {statusOptions.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isVvip && (
                <>
                  <Select value={addedByFilter} onValueChange={(v) => setAddedByFilter(v as AddedBy | "all")}>
                    <SelectTrigger className="h-9 w-[120px]">
                      <SelectValue placeholder="Added By" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="System">System</SelectItem>
                      <SelectItem value="Member">Member</SelectItem>
                    </SelectContent>
                  </Select>
                  {!isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && (
                    <Select value={matchTypeFilter} onValueChange={(v) => setMatchTypeFilter(v as "all" | "Exact" | "Fuzzy")}>
                      <SelectTrigger className="h-9 w-[120px]">
                        <SelectValue placeholder="Match Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="Exact">Exact</SelectItem>
                        <SelectItem value="Fuzzy">Fuzzy</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </>
              )}
              <Select value={dateRangePreset} onValueChange={setDateRangePreset}>
                <SelectTrigger className="h-9 w-[140px]">
                  <SelectValue placeholder="Date range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Last 24 hours">Last 24 hours</SelectItem>
                  <SelectItem value="Last 7 days">Last 7 days</SelectItem>
                  <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                  <SelectItem value="Last 90 days">Last 90 days</SelectItem>
                  <SelectItem value="Last year">Last year</SelectItem>
                  <SelectItem value="Custom Range">Custom range</SelectItem>
                </SelectContent>
              </Select>
              {dateRangePreset === "Custom Range" && (
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={customDateRange.from}
                    onChange={(e) => setCustomDateRange((prev) => ({ ...prev, from: e.target.value }))}
                    className="h-9 w-36"
                  />
                  <Input
                    type="date"
                    value={customDateRange.to}
                    onChange={(e) => setCustomDateRange((prev) => ({ ...prev, to: e.target.value }))}
                    className="h-9 w-36"
                  />
                </div>
              )}
            </div>

            {isVvip ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">VVIP Profiles</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-block">
                        <Button
                          size="sm"
                          onClick={() => {
                            if (!canAddVvipProfile) return
                            openVvipModal()
                          }}
                          disabled={!canAddVvipProfile}
                        >
                          Add VVIP Profile
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      {canAddVvipProfile ? "Add a new VVIP profile (credit consumed on assignment)." : "No VVIP credits available. Contact your administrator."}
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  {showIdentifiersLoading ? (
                    <div className="flex min-h-[320px] items-center justify-center">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Loading identifiers...</span>
                      </div>
                    </div>
                  ) : (
                    paginatedProfiles.map((profile) => (
                    <Card
                      key={profile.id}
                      id={`identifier-row-${profile.id}`}
                      className={cn(
                        "border-2 border-border bg-muted/20 shadow-sm",
                        highlightTargetId === profile.id && "ring-2 ring-primary/50 bg-primary/5",
                      )}
                    >
                      <CardContent className="p-4">
                        <div className="flex gap-6">
                          <div className="flex shrink-0 flex-row items-start gap-1.5">
                            {(() => {
                              const urls = (profile.images ?? []).filter((s): s is string => isImageUrl(s))
                              const rest = urls.slice(1)
                              const maxSmall = 2
                              const showUrls = rest.slice(0, maxSmall)
                              const moreCount = rest.length - maxSmall
                              if (rest.length === 0) {
                                return null
                              }
                              const itemCount = showUrls.length + (moreCount > 0 ? 1 : 0)
                              const fillHeight = itemCount === 3
                              return (
                                <div
                                  className={
                                    fillHeight
                                      ? "flex h-32 w-9 flex-col gap-1 md:h-36 md:w-10"
                                      : "flex w-9 flex-col gap-1 md:w-10"
                                  }
                                >
                                  {showUrls.map((url, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      className={
                                        fillHeight
                                          ? "min-h-0 flex-1 shrink-0 overflow-hidden rounded border border-border bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
                                          : "h-9 w-9 shrink-0 overflow-hidden rounded border border-border bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer md:h-10 md:w-10"
                                      }
                                      onClick={() => setImageViewer({ urls, index: i + 1 })}
                                    >
                                      <img src={url} alt="" className="h-full w-full object-cover" />
                                    </button>
                                  ))}
                                  {moreCount > 0 && (
                                    <button
                                      type="button"
                                      className={
                                        fillHeight
                                          ? "flex min-h-0 flex-1 shrink-0 items-center justify-center rounded border border-border bg-muted/50 text-[10px] font-medium text-muted-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
                                          : "flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-muted/50 text-[10px] font-medium text-muted-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer md:h-10 md:w-10"
                                      }
                                      onClick={() => setImageViewer({ urls, index: 1 + maxSmall })}
                                      title={`+${moreCount} more image${moreCount !== 1 ? "s" : ""}`}
                                    >
                                      +{moreCount}
                                    </button>
                                  )}
                                </div>
                              )
                            })()}
                            <button
                              type="button"
                              className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-muted/30 overflow-hidden md:h-36 md:w-36 focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
                              onClick={() => {
                                const urls = (profile.images ?? []).filter((s): s is string => isImageUrl(s))
                                if (urls.length > 0) setImageViewer({ urls, index: 0 })
                              }}
                            >
                              {profile.images?.length > 0 && isImageUrl(profile.images[0]) ? (
                                <img
                                  src={profile.images[0]}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Image className="h-14 w-14 text-muted-foreground md:h-16 md:w-16" aria-hidden />
                              )}
                            </button>
                          </div>
                          <div className="min-w-0 flex-1 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Name</p>
                                <p className="text-base font-semibold text-foreground">{profile.name}</p>
                              </div>
                              {canEditIdentifiers && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                      {profile.status === "Active" ? "Active" : "Inactive"}
                                    </span>
                                    <Switch
                                      checked={profile.status === "Active"}
                                      onCheckedChange={(checked) =>
                                        updateVvipProfileStatus(profile.id, checked ? "Active" : "Inactive")
                                      }
                                    />
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 gap-1.5"
                                      onClick={() => openScanConfig("vvip", profile.id)}
                                    >
                                      <Settings2 className="h-3.5 w-3.5" />
                                      Configure
                                    </Button>
                                    {profile.scanConfig && Object.keys(profile.scanConfig).filter((k) => profile.scanConfig![k]).length > 0 && (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <span className="inline-flex shrink-0 text-muted-foreground hover:text-foreground" aria-label="Scan schedule configured">
                                            <Clock className="h-4 w-4" />
                                          </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="left" className="max-w-[240px]">
                                          {formatScanConfigTooltip(profile.scanConfig)}
                                        </TooltipContent>
                                      </Tooltip>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                            <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              <p className="text-muted-foreground">
                                <span className="uppercase tracking-wide text-[10px]">Organization: </span>
                                <span className="text-foreground">
                                  {resolveOrgName(
                                    profile.organizationId ?? (profile as { organization_id?: string }).organization_id,
                                    profile.organization,
                                    availableOrganizations,
                                    organizations
                                  ) || "—"}
                                </span>
                              </p>
                              <p className="text-muted-foreground">
                                <span className="uppercase tracking-wide text-[10px]">Added By: </span>
                                <span className="text-foreground">{profile.addedBy ?? "—"}</span>
                                {profile.updatedAt && (
                                  <><span className="text-muted-foreground"> · </span><span className="text-foreground">{profile.updatedAt}</span></>
                                )}
                              </p>
                              <p className="text-muted-foreground">
                                <span className="uppercase tracking-wide text-[10px]">Results Breakdown: </span>
                                <span className="text-foreground">—</span>
                              </p>
                              <p className="text-muted-foreground">
                                <span className="uppercase tracking-wide text-[10px]">Position: </span>
                                <span className="text-foreground">{profile.title || "—"}</span>
                              </p>
                            </div>
                            <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
                              {(() => {
                                const keywords = Array.isArray(profile.keywords) ? profile.keywords : [...(profile.nameVariants ?? []), ...(profile.nicknames ?? []), ...(profile.aliases ?? [])]
                                const values = keywords.map((k) => k.value).filter(Boolean)
                                return (
                                  <div className="text-xs min-w-0">
                                    <p className="uppercase tracking-wide text-[10px] text-muted-foreground">Keywords</p>
                                    <p className="text-foreground mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                                      {values.length === 0 ? (
                                        <span className="text-muted-foreground">—</span>
                                      ) : (
                                        values.map((v, i) => (
                                          <span key={i} className="rounded bg-muted px-1.5 py-0.5">{v}</span>
                                        ))
                                      )}
                                    </p>
                                  </div>
                                )
                              })()}
                              <div className="min-w-0 text-xs">
                                <p className="uppercase tracking-wide text-[10px] text-muted-foreground">Social Profiles</p>
                                <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1">
                                  {(profile.socialProfiles?.length ?? 0) === 0 ? (
                                    <span className="text-muted-foreground">—</span>
                                  ) : (
                                    profile.socialProfiles!.map((sp) => (
                                      <span key={sp.id} className="flex items-center gap-1.5">
                                        <span className="text-foreground">{sp.platform || "—"}</span>
                                        {sp.url ? (
                                          <a
                                            href={sp.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-primary hover:underline truncate max-w-[160px]"
                                            title={sp.url}
                                          >
                                            {sp.url}
                                          </a>
                                        ) : (
                                          <span className="text-muted-foreground">—</span>
                                        )}
                                      </span>
                                    ))
                                  )}
                                </div>
                              </div>
                              <div className="min-w-0 text-xs">
                                <p className="uppercase tracking-wide text-[10px] text-muted-foreground">Email</p>
                                <p className="text-foreground mt-0.5 truncate" title={profile.email}>
                                  {profile.email || <span className="text-muted-foreground">—</span>}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-0 pt-1 border-t border-border/50">
                          {canEditIdentifiers && (
                            <>
                              {profile.status === "Under Review" && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => approveVvipProfile(profile.id)} aria-label="Approve">
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve</TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => openVvipModal(profile)} aria-label="Edit">
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 p-0 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200 hover:bg-transparent dark:hover:bg-transparent"
                                    onClick={() => requestVvipDelete(profile)}
                                    aria-label="Remove"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove</TooltipContent>
                              </Tooltip>
                            </>
                          )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    ))
                  )}
                </div>
                {totalItems > 0 && (
                  <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Show</span>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={(value) => setItemsPerPage(parseInt(value, 10))}
                      >
                        <SelectTrigger className="h-8 w-20 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                      </Select>
                      <span className="text-sm text-muted-foreground">{paginationLabel} per page</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Showing {startItem}-{endItem} of {totalItems.toLocaleString()}{" "}
                        {paginationLabel.charAt(0).toUpperCase() + paginationLabel.slice(1)}
                      </span>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        variant="outline"
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Previous
                      </Button>
                      <div className="flex items-center gap-1 px-2 sm:gap-2 sm:px-4">
                        <span className="text-sm text-muted-foreground">Page</span>
                        <span className="text-sm font-medium text-foreground">{currentPage}</span>
                        <span className="text-sm text-muted-foreground">of {totalPages}</span>
                      </div>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : isLogos ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">Logo Variants</p>
                  {canAddKeywords && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-block">
                        <Button size="sm" onClick={() => openKeywordModal()} disabled={!hasKeywordCreditsRemaining}>
                          Add Logo Variant
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      {hasKeywordCreditsRemaining
                        ? "Add a new logo variant for impersonation detection."
                        : "No Sentiment Analysis keyword capacity remaining. Contact your administrator."}
                    </TooltipContent>
                  </Tooltip>
                  )}
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {paginatedKeywords.map((entry) => (
                    <Card
                      key={entry.id}
                      id={`identifier-row-${entry.id}`}
                      className={cn(
                        "border-2 border-border bg-muted/20 shadow-sm",
                        highlightTargetId === entry.id && "ring-2 ring-primary/50 bg-primary/5",
                      )}
                    >
                      <CardContent className="p-4">
                        <div className="flex gap-4">
                          <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-muted/30 overflow-hidden">
                            {entry.imageUrl ? (
                              <img src={entry.imageUrl} alt="" className="h-full w-full object-contain" />
                            ) : (
                              <Image className="h-16 w-16 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                            <p className="text-sm font-semibold text-foreground truncate" title={entry.value}>
                              {entry.value}
                            </p>
                            <p className="text-muted-foreground truncate" title={entry.hash ?? ""}>
                              <span className="uppercase tracking-wide text-[10px]">Hash: </span>
                              <span className="font-mono text-foreground">{entry.hash ?? "—"}</span>
                            </p>
                            <p className="text-muted-foreground">
                              <span className="uppercase tracking-wide text-[10px]">Organization: </span>
                              <span className="text-foreground">{resolveOrgName(entry.organizationId, entry.organization, availableOrganizations, organizations) || "—"}</span>
                            </p>
                            <p className="text-muted-foreground">
                              <span className="uppercase tracking-wide text-[10px]">Added By: </span>
                              <span className="text-foreground">{entry.addedBy ?? "—"}</span>
                            </p>
                            <p className="text-muted-foreground">
                              <span className="uppercase tracking-wide text-[10px]">Date: </span>
                              <span className="text-foreground">{entry.updatedAt ?? "—"}</span>
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground uppercase tracking-wide text-[10px]">Status: </span>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {entry.status}
                              </span>
                              {canEditIdentifiers && entry.status !== "Under Review" && (
                                <Switch
                                  checked={entry.status === "Active"}
                                  onCheckedChange={(checked) =>
                                    updateKeywordStatus(entry.id, checked ? "Active" : "Inactive")
                                  }
                                />
                              )}
                            </div>
                            <div className="flex flex-wrap gap-0 pt-2">
                          {canEditIdentifiers && (
                            <>
                              {entry.status === "Under Review" && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => approveKeyword(entry.id)} aria-label="Approve">
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve</TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => openKeywordModal(entry)} aria-label="Edit">
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => requestKeywordDelete(entry)} aria-label="Remove">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove</TooltipContent>
                              </Tooltip>
                            </>
                          )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {filteredKeywords.length === 0 && (
                    <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
                      No logo variants configured. Add one to get started.
                    </p>
                  )}
                </div>
                {totalItems > 0 && (
                  <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Show</span>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={(value) => setItemsPerPage(parseInt(value, 10))}
                      >
                        <SelectTrigger className="h-8 w-20 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                      </Select>
                      <span className="text-sm text-muted-foreground">{paginationLabel} per page</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Showing {startItem}-{endItem} of {totalItems.toLocaleString()}{" "}
                        {paginationLabel.charAt(0).toUpperCase() + paginationLabel.slice(1)}
                      </span>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        variant="outline"
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Previous
                      </Button>
                      <div className="flex items-center gap-1 px-2 sm:gap-2 sm:px-4">
                        <span className="text-sm text-muted-foreground">Page</span>
                        <span className="text-sm font-medium text-foreground">{currentPage}</span>
                        <span className="text-sm text-muted-foreground">of {totalPages}</span>
                      </div>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {activeSection === "Data Exposure"
                      ? resolvedActiveSubsection
                      : activeSection === "Fake Ads"
                        ? resolvedActiveSubsection
                        : activeSection === "Leaks"
                          ? resolvedActiveSubsection
                          : isMaliciousSitesTitles
                            ? "Titles"
                            : isMaliciousSitesPhrases
                              ? "Phrases"
                              : isMaliciousSitesFavicons
                                ? "Favicons"
                                : isDomainWatchRegexTab
                                  ? "Regex Patterns"
                                  : isRogueApps
                                    ? "Package IDs"
                                    : "Keywords"}
                  </p>
                  <div className="flex items-center gap-2">
                    {canEditIdentifiers && selectedKeywordIds.size > 0 && (
                      <Button size="sm" variant="destructive" onClick={requestBulkKeywordDelete}>
                        Delete Selected
                      </Button>
                    )}
                    {canAddKeywords && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-block">
                          <Button size="sm" onClick={() => openKeywordModal()} disabled={!hasKeywordCreditsRemaining}>
                            {activeSection === "Data Exposure"
                              ? isDataExposureDevProfiles
                                ? "Add Profile"
                                : "Add Keyword"
                              : activeSection === "Fake Ads"
                                ? "Add Keyword"
                                : isLeaksHostnames
                                  ? "Add Domain"
                                  : isLeaksBins
                                    ? "Add Bin"
                                    : isMaliciousSitesTitles
                                      ? "Add Title"
                                      : isMaliciousSitesPhrases
                                        ? "Add Phrase"
                                        : isMaliciousSitesFavicons
                                          ? "Add Favicon"
                                          : isDomainWatchRegexTab
                                            ? "Add Regex"
                                            : isRogueApps
                                              ? "Add Package"
                                              : "Add Keyword"}
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {hasKeywordCreditsRemaining
                          ? isSentimentAnalysis
                            ? "Add a new row (counts toward your Sentiment Analysis keyword limit)."
                            : "Add a new row for this section."
                          : "No Sentiment Analysis keyword capacity remaining. Contact your administrator."}
                      </TooltipContent>
                    </Tooltip>
                    )}
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overflow-x-auto">
                  <Table className="w-full min-w-[800px]">
                    <TableHeader>
                      <TableRow className="text-xs text-muted-foreground">
                        {canEditIdentifiers && (
                          <TableHead className="w-[1.75rem] min-w-[1.75rem] px-1">
                            <Checkbox
                              checked={allPageKeywordsSelected ? true : somePageKeywordsSelected ? "indeterminate" : false}
                              onCheckedChange={(checked) => {
                                setSelectedKeywordIds((prev) => {
                                  const next = new Set(prev)
                                  if (checked === true) {
                                    paginatedKeywords.forEach((entry) => next.add(entry.id))
                                  } else {
                                    paginatedKeywords.forEach((entry) => next.delete(entry.id))
                                  }
                                  return next
                                })
                              }}
                              aria-label="Select all identifiers on this page"
                            />
                          </TableHead>
                        )}
                        <TableHead className="min-w-[120px] max-w-[240px] whitespace-normal break-words">
                          {activeSection === "Data Exposure"
                            ? isDataExposureDevProfiles
                              ? "Profile URL"
                              : "Keyword"
                            : isMaliciousSitesTitles
                              ? "Title"
                              : isMaliciousSitesPhrases
                                ? "Phrase"
                                : isMaliciousSitesFavicons
                                  ? "Hash"
                                  : isLeaksHostnames
                                    ? "Domain"
                                    : isLeaksBins
                                      ? "Bin number"
                                      : isDomainWatchRegexTab
                                        ? "Regex"
                                        : isRogueApps
                                          ? "Package"
                                          : "Keyword"}
                        </TableHead>
                        <TableHead className="min-w-[5.5rem] whitespace-normal break-words">Organization</TableHead>
                        <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Added By</TableHead>
                        {showsLocationColumn && <TableHead className="min-w-[4rem] whitespace-normal break-words">Location</TableHead>}
                        {isRogueApps && <TableHead className="min-w-[5rem] whitespace-normal break-words">Legit App URL</TableHead>}
                        {supportsKeywordTypes && <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Entry Type</TableHead>}
                        {isDomainImpersonation && <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Match Type</TableHead>}
                        {!supportsKeywordTypes && !isDomainImpersonation && !isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Match Type</TableHead>}
                        <TableHead className="min-w-[6rem] whitespace-normal break-words">Results Breakdown</TableHead>
                        <TableHead className="min-w-[3rem] w-0 whitespace-normal break-words">Signal</TableHead>
                        {supportsPlatformScanConfig ? (
                          <TableHead className="min-w-[7rem] whitespace-normal break-words">Scan Frequency per platform</TableHead>
                        ) : (
                          <TableHead className="min-w-[5rem] whitespace-normal break-words">Scan Frequency</TableHead>
                        )}
                        <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Status</TableHead>
                        <TableHead className="min-w-[5rem] whitespace-normal break-words">Date</TableHead>
                        {isInternalUser && <TableHead className="min-w-[5rem] text-right whitespace-normal break-words">Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {showIdentifiersLoading ? (
                        <TableRow>
                          <TableCell
                            colSpan={
                              10 +
                              (canEditIdentifiers ? 1 : 0) +
                              (showsLocationColumn ? 1 : 0) +
                              (isRogueApps ? 1 : 0) +
                              (isInternalUser ? 1 : 0)
                            }
                            className="py-10 text-center text-xs text-muted-foreground"
                          >
                            <div className="flex items-center justify-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Loading identifiers...</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        <>
                          {paginatedKeywords.map((entry) => {
                            const signal = getResultSignal(entry)
                            const config = signal ? signalConfig[signal] : null
                            return (
                            <TableRow
                              key={entry.id}
                              id={`identifier-row-${entry.id}`}
                              className={cn(
                                "text-sm",
                                highlightTargetId === entry.id && "bg-primary/10 ring-2 ring-inset ring-primary/40",
                              )}
                            >
                              {canEditIdentifiers && (
                                <TableCell className="w-[1.75rem] min-w-[1.75rem] px-1 align-top">
                                  <Checkbox
                                    checked={selectedKeywordIds.has(entry.id)}
                                    onCheckedChange={(checked) => {
                                      setSelectedKeywordIds((prev) => {
                                        const next = new Set(prev)
                                        if (checked === true) next.add(entry.id)
                                        else next.delete(entry.id)
                                        return next
                                      })
                                    }}
                                    aria-label={`Select ${entry.value}`}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="font-mono text-xs text-foreground align-top min-w-[120px] max-w-[240px]">
                                <div className="min-w-0 max-w-full break-words whitespace-normal">{entry.value}</div>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground min-w-[5.5rem]">
                                {resolveOrgName(entry.organizationId, entry.organization, availableOrganizations, organizations) || "—"}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground min-w-[4.5rem]">
                                {entry.addedBy ?? "—"}
                              </TableCell>
                              {showsLocationColumn && (
                                <TableCell className="text-xs text-muted-foreground min-w-[4rem]">{entry.location ?? "—"}</TableCell>
                              )}
                              {isRogueApps && (
                                <TableCell className="text-xs text-muted-foreground min-w-[5rem] max-w-[140px] truncate" title={entry.legitAppUrl}>
                                  {entry.legitAppUrl ?? "—"}
                                </TableCell>
                              )}
                              {supportsKeywordTypes && (
                                <TableCell className="min-w-[4.5rem]">
                                  <Badge variant="outline">{entry.keywordType ?? "Keyword"}</Badge>
                                </TableCell>
                              )}
                              {isDomainImpersonation && (
                                <TableCell className="min-w-[4.5rem]">{entry.matchType}</TableCell>
                              )}
                              {!supportsKeywordTypes && !isDomainImpersonation && !isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && <TableCell className="min-w-[4.5rem]">{entry.matchType}</TableCell>}
                              <TableCell className="text-xs text-muted-foreground min-w-[6rem]">
                                {entry.resultsBreakdown
                                  ? `${entry.resultsBreakdown.threats} threats / ${entry.resultsBreakdown.noise} noise`
                                  : "—"}
                              </TableCell>
                              <TableCell className="min-w-[3rem] w-0">
                                {config ? (() => {
                                  const SignalIcon = config.Icon
                                  return (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <span className="inline-flex items-center gap-1" title={config.meaning}>
                                          <SignalIcon className={cn("h-4 w-4 shrink-0", config.iconClass)} aria-hidden />
                                          <span className="sr-only">{config.label}</span>
                                        </span>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p className="font-medium">{config.label}</p>
                                        <p className="text-xs text-muted-foreground">{config.meaning}</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  )
                                })() : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </TableCell>
                              {supportsPlatformScanConfig ? (
                                <TableCell className="min-w-[7rem]">
                                  {canEditIdentifiers ? (
                                    <div className="flex items-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 gap-1.5"
                                        onClick={() => openScanConfig("keyword", entry.id)}
                                      >
                                        <Settings2 className="h-3.5 w-3.5" />
                                        Configure
                                      </Button>
                                      {entry.scanConfig && Object.keys(entry.scanConfig).filter((k) => entry.scanConfig![k]).length > 0 && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span className="inline-flex shrink-0 text-muted-foreground hover:text-foreground" aria-label="Scan schedule configured">
                                              <Clock className="h-4 w-4" />
                                            </span>
                                          </TooltipTrigger>
                                          <TooltipContent side="left" className="max-w-[240px]">
                                            {formatScanConfigTooltip(entry.scanConfig)}
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">{formatFrequency(entry.frequency, entry.customTime)}</span>
                                  )}
                                </TableCell>
                              ) : (
                                <TableCell className="min-w-[5rem]">{formatFrequency(entry.frequency, entry.customTime)}</TableCell>
                              )}
                              <TableCell className="min-w-[4.5rem]">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                                    {entry.status}
                                  </span>
                                  {canEditIdentifiers && entry.status !== "Under Review" && (
                                    <Switch
                                      checked={entry.status === "Active"}
                                      onCheckedChange={(checked) =>
                                        updateKeywordStatus(entry.id, checked ? "Active" : "Inactive")
                                      }
                                    />
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground min-w-[5rem]">
                                {entry.updatedAt ?? "—"}
                              </TableCell>
                              {isInternalUser && (
                                <TableCell className="text-right min-w-[5rem]">
                                  {canEditIdentifiers ? (
                                    <div className="flex justify-end gap-0">
                                      {entry.status === "Under Review" && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => approveKeyword(entry.id)} aria-label="Approve">
                                              <CheckCircle className="h-4 w-4" />
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>Approve</TooltipContent>
                                        </Tooltip>
                                      )}
                                      {isSentimentAnalysis && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              size="icon"
                                              variant="ghost"
                                              className="h-7 w-7 p-0 text-purple-600 hover:bg-transparent hover:text-purple-800 dark:text-purple-400 dark:hover:bg-transparent dark:hover:text-purple-200"
                                              onClick={() => openSentimentScanDialog(entry)}
                                              disabled={scanningSentimentKeywordId !== null}
                                              aria-label="Run sentiment scan"
                                            >
                                              {scanningSentimentKeywordId === entry.id ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                              ) : (
                                                <Scan className="h-4 w-4" />
                                              )}
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>Run Sentiment Scan</TooltipContent>
                                        </Tooltip>
                                      )}
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => openKeywordModal(entry)} aria-label="Edit">
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Edit</TooltipContent>
                                      </Tooltip>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <Button size="icon" variant="ghost" className="h-7 w-7 p-0 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200 hover:bg-transparent dark:hover:bg-transparent" onClick={() => requestKeywordDelete(entry)} aria-label="Remove">
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Remove</TooltipContent>
                                      </Tooltip>
                                    </div>
                                  ) : null}
                                </TableCell>
                              )}
                            </TableRow>
                          )})}
                          {filteredKeywords.length === 0 && (
                            <TableRow>
                              <TableCell
                                colSpan={
                                  10 +
                                  (canEditIdentifiers ? 1 : 0) +
                                  (showsLocationColumn ? 1 : 0) +
                                  (isRogueApps ? 1 : 0) +
                                  (isInternalUser ? 1 : 0)
                                }
                                className="py-6 text-center text-xs text-muted-foreground"
                              >
                                No keywords configured for this incident type.
                              </TableCell>
                            </TableRow>
                          )}
                        </>
                      )}
                    </TableBody>
                  </Table>
                </div>
                {totalItems > 0 && (
                  <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Show</span>
                      <Select
                        value={itemsPerPage.toString()}
                        onValueChange={(value) => setItemsPerPage(parseInt(value, 10))}
                      >
                        <SelectTrigger className="h-8 w-20 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                      </Select>
                      <span className="text-sm text-muted-foreground">{paginationLabel} per page</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Showing {startItem}-{endItem} of {totalItems.toLocaleString()}{" "}
                        {paginationLabel.charAt(0).toUpperCase() + paginationLabel.slice(1)}
                      </span>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        variant="outline"
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Previous
                      </Button>
                      <div className="flex items-center gap-1 px-2 sm:gap-2 sm:px-4">
                        <span className="text-sm text-muted-foreground">Page</span>
                        <span className="text-sm font-medium text-foreground">{currentPage}</span>
                        <span className="text-sm text-muted-foreground">of {totalPages}</span>
                      </div>
                      <Button
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="h-8 px-3 text-sm sm:px-4"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            </>
            )}
          </CardContent>
        </Card>
        )}
      </div>

      <Dialog open={sentimentScanModalOpen} onOpenChange={setSentimentScanModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Run Sentiment Scan</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Keyword</p>
              <p className="mt-1 break-words font-mono text-sm text-foreground">{sentimentScanTarget?.value ?? "—"}</p>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Platforms *</p>
                <p className="mt-1 text-xs text-muted-foreground">Select at least one platform for this manual scan.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {SENTIMENT_SCAN_PLATFORMS.map((platform) => (
                  <label
                    key={platform.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-border/70 bg-background/60 p-3 text-sm"
                  >
                    <Checkbox
                      checked={sentimentScanPlatforms.includes(platform.id)}
                      onCheckedChange={(checked) => toggleSentimentScanPlatform(platform.id, checked === true)}
                      disabled={scanningSentimentKeywordId !== null}
                      aria-label={`Scan ${platform.label}`}
                    />
                    <span>{platform.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Lookback Days</p>
              <Input
                type="number"
                min={1}
                max={30}
                value={sentimentScanLookbackDays}
                onChange={(event) => setSentimentScanLookbackDays(event.target.value)}
                disabled={scanningSentimentKeywordId !== null}
                className="max-w-[160px]"
              />
              <p className="text-xs text-muted-foreground">Maximum 30 days. Defaults to 30.</p>
            </div>

            {activeSentimentScan && (
              <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current Scan</p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{activeSentimentScan.scanRunId}</p>
                  </div>
                  <Badge variant="outline" className={scanStatusBadgeClass(activeSentimentScan.status)}>
                    {activeSentimentScan.status}
                  </Badge>
                </div>
                <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                  <span>{activeSentimentScan.created ?? 0} new</span>
                  <span>{activeSentimentScan.duplicates ?? 0} duplicates</span>
                  <span>{activeSentimentScan.failed ?? 0} failed</span>
                  <span>{activeSentimentScan.empty ?? 0} empty</span>
                </div>
                {activeSentimentScan.errorMessage && (
                  <p className="mt-2 text-xs text-destructive">{activeSentimentScan.errorMessage}</p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent Scan History</p>
                  <p className="mt-1 text-xs text-muted-foreground">Latest scan runs for this keyword.</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-transparent"
                  onClick={() => sentimentScanTarget && void loadSentimentScanHistory(sentimentScanTarget.id)}
                  disabled={!sentimentScanTarget || isLoadingSentimentScanHistory}
                >
                  {isLoadingSentimentScanHistory ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-3.5 w-3.5" />
                  )}
                  Refresh
                </Button>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-lg border border-border/70">
                {isLoadingSentimentScanHistory ? (
                  <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading scan history...
                  </div>
                ) : sentimentScanHistoryError ? (
                  <div className="p-4 text-sm text-destructive">{sentimentScanHistoryError}</div>
                ) : sentimentScanHistory.length === 0 ? (
                  <div className="p-4 text-sm text-muted-foreground">No scan history yet.</div>
                ) : (
                  <div className="divide-y divide-border/70">
                    {sentimentScanHistory.map((item) => (
                      <div key={item.scanRunId} className="space-y-2 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">
                              {item.type === "manual" ? "Manual" : "Scheduled"} scan · {formatDateTime(item.scanDate)}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.platforms.map(formatSentimentScanPlatform).join(", ")} · {item.lookbackDays} day
                              {item.lookbackDays === 1 ? "" : "s"} · {formatDuration(item.durationSeconds)}
                            </p>
                          </div>
                          <Badge variant="outline" className={scanStatusBadgeClass(item.status)}>
                            {item.status}
                          </Badge>
                        </div>
                        <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                          <span>{item.newFindingsCount ?? 0} new</span>
                          <span>{item.duplicateCount ?? 0} duplicates</span>
                          <span>{item.failedCount ?? 0} failed</span>
                          <span>{item.emptyCount ?? 0} empty</span>
                        </div>
                        {item.errorMessage && <p className="text-xs text-destructive">{item.errorMessage}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSentimentScanModalOpen(false)}>
                Close
              </Button>
              <Button
                onClick={() => void runSentimentScan()}
                disabled={scanningSentimentKeywordId !== null || sentimentScanPlatforms.length === 0}
              >
                {scanningSentimentKeywordId === sentimentScanTarget?.id ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Scan className="mr-2 h-4 w-4" />
                    Run Scan
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={keywordModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setLogoFile(null)
            if (logoPreviewUrl) {
              URL.revokeObjectURL(logoPreviewUrl)
              setLogoPreviewUrl(null)
            }
          }
          setKeywordModalOpen(open)
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {activeSection === "Data Exposure"
                ? isDataExposureDevProfiles
                  ? editingKeywordId
                    ? "Edit Profile"
                    : "Add Profile"
                  : editingKeywordId
                    ? "Edit Keyword"
                    : "Add Keyword"
                : isMaliciousSitesTitles
                  ? editingKeywordId
                    ? "Edit Title"
                    : "Add Title"
                  : isMaliciousSitesPhrases
                    ? editingKeywordId
                      ? "Edit Phrase"
                      : "Add Phrase"
                    : isMaliciousSitesFavicons
                      ? editingKeywordId
                        ? "Edit Favicon"
                        : "Add Favicon"
                      : isDomainWatchRegexTab
                        ? editingKeywordId
                          ? "Edit Regex"
                          : "Add Regex"
                        : isRogueApps
                          ? editingKeywordId
                            ? "Edit Package"
                            : "Add Package"
                          : isLeaksHostnames
                            ? editingKeywordId
                              ? "Edit Domain"
                              : "Add Domain"
                            : isLeaksBins
                              ? editingKeywordId
                                ? "Edit Bin"
                                : "Add Bin"
                              : isLogos
                                ? editingKeywordId
                                  ? "Edit Logo Variant"
                                  : "Add Logo Variant"
                                : editingKeywordId
                                  ? "Edit Keyword"
                                  : "Add Keyword"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {isLogos && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Logo image</p>
                <div className="flex flex-col gap-2">
                  <Input
                    type="file"
                    accept="image/*"
                    className="cursor-pointer file:mr-2 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-primary-foreground"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl)
                        setLogoFile(file)
                        setLogoPreviewUrl(URL.createObjectURL(file))
                      }
                    }}
                  />
                  {(logoPreviewUrl || keywordForm.imageUrl) && (
                    <div className="mt-1 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
                      <img
                        src={logoPreviewUrl ?? keywordForm.imageUrl}
                        alt="Logo preview"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {activeSection === "Data Exposure"
                  ? isDataExposureDevProfiles
                    ? "Profile URL"
                    : "Keyword"
                  : isMaliciousSitesTitles
                    ? "Title"
                    : isMaliciousSitesPhrases
                      ? "Phrase"
                      : isMaliciousSitesFavicons
                        ? "Hash"
                        : isRogueApps
                          ? "Package"
                          : isLeaksHostnames
                            ? "Domain"
                            : isLeaksBins
                              ? "Bin number"
                              : isLogos
                                ? "Variant name"
                                : isDomainWatchRegexTab
                                  ? "Regex"
                                  : isDomainWatchKeywordsTab
                                    ? "Keyword"
                                    : isDomainImpersonation
                                      ? "Keyword / Pattern"
                                      : "Keyword"}
              </p>
              {supportsBulkTextAdd ? (
                <Textarea
                  value={keywordBulkInput}
                  onChange={(event) => {
                    setKeywordBulkInput(event.target.value)
                    if (keywordFormErrors.value) setKeywordFormErrors((prev) => ({ ...prev, value: "" }))
                  }}
                  placeholder={
                    activeSection === "Data Exposure"
                      ? isDataExposureDevProfiles
                        ? "Paste profile URLs (one per line)"
                        : "Paste keywords (one per line)"
                      : isMaliciousSitesTitles
                        ? "Paste titles (one per line)"
                        : isMaliciousSitesPhrases
                          ? "Paste phrases (one per line)"
                          : isMaliciousSitesFavicons
                            ? "Paste hash values (one per line)"
                            : isRogueApps
                              ? "Paste package IDs (one per line)"
                              : isLeaksHostnames
                                ? "Paste domains (one per line)"
                                : isLeaksBins
                                  ? "Paste bin numbers (one per line)"
                                  : "Paste keywords (one per line)"
                  }
                  rows={4}
                />
              ) : (
                <Input
                  value={keywordForm.value}
                  onChange={(event) => {
                    setKeywordForm((prev) => ({ ...prev, value: event.target.value }))
                    if (keywordFormErrors.value) setKeywordFormErrors((prev) => ({ ...prev, value: "" }))
                  }}
                  placeholder={
                    activeSection === "Data Exposure"
                      ? isDataExposureDevProfiles
                        ? "https://..."
                        : "e.g. keyword or pattern"
                      : isMaliciousSitesTitles
                        ? "e.g. Secure Login Page"
                        : isMaliciousSitesPhrases
                          ? "e.g. verify your account"
                          : isMaliciousSitesFavicons
                            ? "e.g. sha256:..."
                            : isRogueApps
                              ? "e.g. com.brand.official.app"
                              : isLeaksHostnames
                                ? "e.g. leak.example.com"
                                : isLeaksBins
                                  ? "e.g. 123456789"
                                  : isLogos
                                    ? "e.g. primary-logo-variant"
                                    : isDomainWatchRegexTab
                                      ? "e.g. brand-(login|verify)"
                                      : "e.g. brand support login"
                  }
                />
              )}
              {keywordFormErrors.value && (
                <p className="text-xs text-destructive" role="alert">{keywordFormErrors.value}</p>
              )}
              {isDomainWatchRegexTab && keywordForm.value.trim() && (
                <>
                  <p
                    className={cn(
                      "text-xs",
                      validateRegexPattern(keywordForm.value).valid
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive"
                    )}
                    role="status"
                  >
                    {validateRegexPattern(keywordForm.value).valid
                      ? "Valid pattern"
                      : `Invalid: ${validateRegexPattern(keywordForm.value).error}`}
                  </p>
                  <div className="space-y-2 rounded-lg border border-border/70 bg-muted/30 p-3">
                    <p className="text-xs font-medium text-foreground">Test this pattern</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <Input
                        placeholder="Sample text to test..."
                        value={regexTestSample}
                        onChange={(e) => {
                          setRegexTestSample(e.target.value)
                          setRegexTestResult(null)
                        }}
                        className="flex-1 min-w-[160px]"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const v = validateRegexPattern(keywordForm.value)
                          if (!v.valid) {
                            setRegexTestResult("invalid")
                            return
                          }
                          try {
                            const matches = new RegExp(keywordForm.value.trim()).test(regexTestSample)
                            setRegexTestResult(matches ? "matches" : "no-match")
                          } catch {
                            setRegexTestResult("invalid")
                          }
                        }}
                      >
                        Test
                      </Button>
                    </div>
                    {regexTestResult === "matches" && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">Matches</p>
                    )}
                    {regexTestResult === "no-match" && (
                      <p className="text-xs text-muted-foreground">No match</p>
                    )}
                    {regexTestResult === "invalid" && (
                      <p className="text-xs text-destructive">Invalid pattern</p>
                    )}
                  </div>
                </>
              )}
              </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                <SearchableOrganizationSelect
                  value={keywordForm.organization ?? ""}
                  onValueChange={(value) => {
                    setKeywordForm((prev) => ({ ...prev, organization: value }))
                    if (keywordFormErrors.organization) setKeywordFormErrors((prev) => ({ ...prev, organization: "" }))
                  }}
                  organizations={availableOrganizations}
                  placeholder="Select organization"
                  valueBy="name"
                />
                {keywordFormErrors.organization && (
                  <p className="text-xs text-destructive" role="alert">{keywordFormErrors.organization}</p>
                )}
              </div>
              {isInternalUser && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Added By</p>
                  <Select
                    value={keywordForm.addedBy ?? "Member"}
                    onValueChange={(value: AddedBy) => setKeywordForm((prev) => ({ ...prev, addedBy: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="System">System</SelectItem>
                      <SelectItem value="Member">Member</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            {showsLocationColumn && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Location</p>
                <Input
                  value={keywordForm.location ?? ""}
                  onChange={(event) => setKeywordForm((prev) => ({ ...prev, location: event.target.value }))}
                  placeholder="e.g. platform or region"
                />
              </div>
            )}
            {isRogueApps && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legit App URL</p>
                <Input
                  value={keywordForm.legitAppUrl ?? ""}
                  onChange={(event) => setKeywordForm((prev) => ({ ...prev, legitAppUrl: event.target.value }))}
                  placeholder="https://..."
                />
              </div>
            )}
            {isLogos && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hash (optional)</p>
                <Input
                  value={keywordForm.hash ?? ""}
                  onChange={(event) => setKeywordForm((prev) => ({ ...prev, hash: event.target.value }))}
                  placeholder="e.g. sha256:..."
                />
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {supportsKeywordTypes && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Entry Type</p>
                  <Select
                    value={keywordForm.keywordType ?? "Keyword"}
                    onValueChange={(value: string) =>
                      setKeywordForm((prev) => ({ ...prev, keywordType: value as KeywordEntry["keywordType"] }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {keywordTypeOptions.map((option) => (
                        <SelectItem key={option ?? "Keyword"} value={option ?? "Keyword"}>
                          {option ?? "Keyword"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {(isDomainImpersonation || (!supportsKeywordTypes && !isDomainImpersonation && !isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && !isLogos)) && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Match Type</p>
                  <Select
                    value={keywordForm.matchType ?? "Exact"}
                    onValueChange={(value: string) =>
                      setKeywordForm((prev) => ({ ...prev, matchType: value as KeywordEntry["matchType"] }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Exact">Exact</SelectItem>
                      <SelectItem value="Fuzzy">Fuzzy</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!isLogos && !supportsPlatformScanConfig && (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scan Frequency</p>
                    <Select
                      value={keywordForm.frequency}
                      onValueChange={(value: KeywordEntry["frequency"]) =>
                        setKeywordForm((prev) => ({ ...prev, frequency: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {scanFrequencyOptions.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {keywordForm.frequency === "Custom" && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Custom Time</p>
                      <Input
                        type="time"
                        value={keywordForm.customTime}
                        onChange={(event) => {
                          setKeywordForm((prev) => ({ ...prev, customTime: event.target.value }))
                          if (keywordFormErrors.customTime) setKeywordFormErrors((prev) => ({ ...prev, customTime: "" }))
                        }}
                        className="h-9"
                      />
                      {keywordFormErrors.customTime && (
                        <p className="text-xs text-destructive" role="alert">{keywordFormErrors.customTime}</p>
                      )}
                    </div>
                  )}
                </>
              )}
              {isInternalUser && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                  <Select
                    value={keywordForm.status}
                    onValueChange={(value: KeywordStatus) =>
                      setKeywordForm((prev) => ({ ...prev, status: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setKeywordModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveKeyword} disabled={isSavingKeyword}>
                {isSavingKeyword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!imageViewer} onOpenChange={(open) => !open && setImageViewer(null)}>
        <DialogContent
          className="max-w-4xl p-0 gap-0 overflow-hidden"
          onPointerDownOutside={() => setImageViewer(null)}
          onEscapeKeyDown={() => setImageViewer(null)}
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">View profile image</DialogTitle>
          {imageViewer && imageViewer.urls.length > 0 && (
            <div className="relative flex items-center justify-center bg-muted/30 min-h-[60vh]">
              <img
                src={imageViewer.urls[imageViewer.index]}
                alt=""
                className="max-h-[85vh] w-auto max-w-full object-contain"
              />
              {imageViewer.urls.length > 1 && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full"
                    onClick={() =>
                      setImageViewer((prev) =>
                        prev
                          ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length }
                          : null
                      )
                    }
                    aria-label="Previous"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full"
                    onClick={() =>
                      setImageViewer((prev) =>
                        prev
                          ? { ...prev, index: (prev.index + 1) % prev.urls.length }
                          : null
                      )
                    }
                    aria-label="Next"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs text-muted-foreground bg-background/80 px-2 py-1 rounded">
                    {imageViewer.index + 1} / {imageViewer.urls.length}
                  </span>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={vvipModalOpen} onOpenChange={setVvipModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingVvipId ? "Edit VVIP Profile" : "Add VVIP Profile"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Executive Info</p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Input
                    value={vvipForm.name}
                    onChange={(event) => {
                      setVvipForm((prev) => ({ ...prev, name: event.target.value }))
                      if (vvipFormErrors.name) setVvipFormErrors((prev) => ({ ...prev, name: "" }))
                    }}
                    placeholder="Name"
                  />
                  {vvipFormErrors.name && (
                    <p className="text-xs text-destructive" role="alert">{vvipFormErrors.name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Input
                    value={vvipForm.title}
                    onChange={(event) => {
                      setVvipForm((prev) => ({ ...prev, title: event.target.value }))
                      if (vvipFormErrors.title) setVvipFormErrors((prev) => ({ ...prev, title: "" }))
                    }}
                    placeholder="Position"
                  />
                  {vvipFormErrors.title && (
                    <p className="text-xs text-destructive" role="alert">{vvipFormErrors.title}</p>
                  )}
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Input
                    value={vvipForm.email}
                    onChange={(event) => {
                      setVvipForm((prev) => ({ ...prev, email: event.target.value }))
                      if (vvipFormErrors.email) setVvipFormErrors((prev) => ({ ...prev, email: "" }))
                    }}
                    placeholder="Email"
                    type="email"
                    className={vvipFormErrors.email ? "border-destructive" : undefined}
                    aria-invalid={!!vvipFormErrors.email}
                  />
                  {vvipFormErrors.email && (
                    <p className="text-xs text-destructive" role="alert">{vvipFormErrors.email}</p>
                  )}
                </div>
                <div className="space-y-2 md:col-span-2">
                  <SearchableOrganizationSelect
                    value={vvipForm.organization}
                    onValueChange={(value) => {
                      setVvipForm((prev) => ({ ...prev, organization: value }))
                      if (vvipFormErrors.organization) setVvipFormErrors((prev) => ({ ...prev, organization: "" }))
                    }}
                    organizations={availableOrganizations}
                    placeholder="Select organization"
                    valueBy="name"
                  />
                  {vvipFormErrors.organization && (
                    <p className="text-xs text-destructive" role="alert">{vvipFormErrors.organization}</p>
                  )}
                </div>
                {isInternalUser && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Added By</p>
                    <Select
                      value={vvipForm.addedBy}
                      onValueChange={(value: AddedBy) => setVvipForm((prev) => ({ ...prev, addedBy: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="System">System</SelectItem>
                        <SelectItem value="Member">Member</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Social Profiles</p>
              <div className="space-y-2">
                {vvipForm.socialProfiles.map((sp) => (
                  <div key={sp.id} className="flex flex-wrap items-center gap-2">
                    <Input
                      value={sp.platform}
                      onChange={(event) => updateSocialProfile(sp.id, { platform: event.target.value })}
                      placeholder="Platform (e.g. LinkedIn)"
                      className="w-32"
                    />
                    <Input
                      value={sp.url}
                      onChange={(event) => updateSocialProfile(sp.id, { url: event.target.value })}
                      placeholder="Profile URL"
                      className="flex-1 min-w-[160px]"
                    />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50" onClick={() => removeSocialProfile(sp.id)} aria-label="Remove">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Remove</TooltipContent>
                    </Tooltip>
                  </div>
                ))}
                {vvipForm.socialProfiles.length === 0 && (
                  <div className="rounded border border-dashed border-border/70 p-3 text-xs text-muted-foreground">
                    No social profiles yet.
                  </div>
                )}
                <Button size="sm" variant="outline" className="bg-transparent" onClick={addSocialProfile}>
                  Add
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Keywords
              </p>
              <p className="text-xs text-muted-foreground">
                Name variants, nicknames, and aliases — add all terms used to detect this executive.
              </p>
              <div className="space-y-2">
                {vvipForm.keywords.map((keyword) => (
                  <div key={keyword.id} className="flex flex-wrap items-center gap-2">
                    <Input
                      value={keyword.value}
                      onChange={(event) => updateVvipKeyword(keyword.id, { value: event.target.value })}
                      placeholder="Keyword"
                      className="flex-1"
                    />
                    <Select
                      value={keyword.frequency}
                      onValueChange={(value: VvipKeyword["frequency"]) =>
                        updateVvipKeyword(keyword.id, { frequency: value })
                      }
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {scanFrequencyOptions.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {keyword.frequency === "Custom" && (
                      <Input
                        type="time"
                        value={keyword.customTime ?? ""}
                        onChange={(event) =>
                          updateVvipKeyword(keyword.id, { customTime: event.target.value })
                        }
                        className="h-9 w-28"
                      />
                    )}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50" onClick={() => removeVvipKeyword(keyword.id)} aria-label="Remove">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Remove</TooltipContent>
                    </Tooltip>
                  </div>
                ))}
                {vvipForm.keywords.length === 0 && (
                  <div className="rounded border border-dashed border-border/70 p-3 text-xs text-muted-foreground">
                    No keywords yet. Add name variants, nicknames, or aliases.
                  </div>
                )}
                <Button size="sm" variant="outline" className="bg-transparent" onClick={addVvipKeyword}>
                  Add
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Picture</p>
              <p className="text-xs text-muted-foreground">First image is used as the primary profile picture. Images are uploaded when you save.</p>
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  const files = Array.from(event.target.files || [])
                  if (files.length === 0) return
                  setVvipForm((prev) => ({
                    ...prev,
                    images: [...prev.images, ...files],
                  }))
                  event.target.value = ""
                }}
              />
              <div className="flex flex-wrap gap-2">
                {vvipForm.images.map((item, idx) => (
                  <div
                    key={item instanceof File ? `file-${idx}-${item.name}` : `url-${idx}-${item}`}
                    className="relative flex items-center rounded-lg border border-border/70 bg-muted/10 overflow-hidden"
                  >
                    {item instanceof File ? (
                      <span className="flex items-center gap-2 py-2 pl-3 pr-8 text-xs">
                        <Image className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="truncate max-w-[120px]">{item.name}</span>
                        {idx === 0 && <span className="text-muted-foreground">(primary)</span>}
                      </span>
                    ) : isImageUrl(item) ? (
                      <img src={item} alt="" className="h-14 w-14 object-cover shrink-0 md:h-16 md:w-16" />
                    ) : (
                      <span className="py-2 pl-3 pr-8 text-xs truncate max-w-[120px]">{item}</span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-0.5 right-0.5 h-5 w-5 min-w-0 rounded-full bg-background/80 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
                      onClick={() =>
                        setVvipForm((prev) => ({
                          ...prev,
                          images: prev.images.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Platforms</p>
              <div className="flex flex-wrap gap-2">
                {["Social", "Web", "Messaging", "Forums"].map((platform) => {
                  const active = vvipForm.platforms.includes(platform)
                  return (
                    <Button
                      key={platform}
                      type="button"
                      size="sm"
                      variant={active ? "secondary" : "outline"}
                      className="bg-transparent"
                      onClick={() =>
                        setVvipForm((prev) => ({
                          ...prev,
                          platforms: active
                            ? prev.platforms.filter((item) => item !== platform)
                            : [...prev.platforms, platform],
                        }))
                      }
                    >
                      {platform}
                    </Button>
                  )
                })}
              </div>
            </div>

            {isInternalUser && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                <Select
                  value={vvipForm.status}
                  onValueChange={(value: KeywordStatus) => setVvipForm((prev) => ({ ...prev, status: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setVvipModalOpen(false)} disabled={isSavingVvipProfile}>
                Cancel
              </Button>
              <Button onClick={saveVvipProfile} disabled={isSavingVvipProfile}>
                {isSavingVvipProfile ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Profile"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
        onConfirm={handleConfirmDelete}
        title={deleteTarget?.type === "keyword-bulk" ? "Delete selected identifiers?" : "Delete?"}
        description={
          deleteTarget?.type === "keyword-bulk"
            ? `This cannot be undone. This will permanently delete ${deleteTarget.count} selected identifier${deleteTarget.count === 1 ? "" : "s"} from this page.`
            : "This cannot be undone."
        }
        itemName={
          deleteTarget?.type === "keyword"
            ? deleteTarget.label
            : deleteTarget?.type === "keyword-bulk"
              ? undefined
            : deleteTarget?.type === "vvip"
              ? deleteTarget.name
              : undefined
        }
        isLoading={isDeleting}
        error={deleteError}
      />

      <Dialog open={scanConfigModalOpen} onOpenChange={setScanConfigModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Scan configuration</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Set how often to scan each platform. Supported intervals: 12h, 1d, 3d, 1w, 2w, 1m, 1q.
            Choose Disabled to turn off scheduled scans for a platform.
          </p>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {scanConfigPlatforms.map((platform) => (
              <div key={platform.id} className="flex items-center justify-between gap-4 rounded-lg border border-border/70 px-3 py-2">
                <span className="text-sm font-medium">{platform.label}</span>
                <Select
                  value={scanConfigForm[platform.id] ?? DISABLED_SCAN_FREQUENCY}
                  onValueChange={(value) =>
                    setScanConfigForm((prev) => ({ ...prev, [platform.id]: value }))
                  }
                >
                  <SelectTrigger className="h-9 w-32 justify-between">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DISABLED_SCAN_FREQUENCY}>Disabled</SelectItem>
                    {PLATFORM_FREQUENCY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
            {isSentimentAnalysis &&
              SENTIMENT_FUTURE_SCAN_PLATFORMS.map((platform) => (
                <div
                  key={platform.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-dashed border-border/70 px-3 py-2 opacity-60"
                >
                  <div>
                    <span className="text-sm font-medium">{platform.label}</span>
                    <p className="text-[11px] text-muted-foreground">Future support</p>
                  </div>
                  <Button size="sm" variant="outline" className="pointer-events-none bg-transparent" disabled>
                    Disabled
                  </Button>
                </div>
              ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setScanConfigModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveScanConfig} disabled={isSavingScanConfig}>
              {isSavingScanConfig ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {keywordCredits.creditBillingOrgDialog}
      {keywordCredits.creditBillingSubscriptionDialog}
      {vvipCredits.creditBillingOrgDialog}
      {vvipCredits.creditBillingSubscriptionDialog}
    </div>
  )
}
