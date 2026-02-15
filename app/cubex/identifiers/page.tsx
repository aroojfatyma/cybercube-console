"use client"

import { useEffect, useMemo, useState } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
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
} from "lucide-react"
import { IdentifiersSidebar, type IdentifierSection } from "./components/IdentifiersSidebar"

type ScanFrequency = "Every Hour" | "Daily" | "Weekly" | "Monthly" | "Custom"

/** Per-platform scan interval for Brand Impersonation & VVIP (1h, 4h, 12h, 1d, 1w, 1m, 1q) */
export type PlatformScanFrequency = "1h" | "4h" | "12h" | "1d" | "1w" | "1m" | "1q"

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

const PLATFORM_FREQUENCY_OPTIONS: { value: PlatformScanFrequency; label: string }[] = [
  { value: "1h", label: "1h" },
  { value: "4h", label: "4h" },
  { value: "12h", label: "12h" },
  { value: "1d", label: "1d" },
  { value: "1w", label: "1w" },
  { value: "1m", label: "1m" },
  { value: "1q", label: "1q" },
]

type KeywordStatus = "Active" | "Inactive" | "Under Review"

type AddedBy = "System" | "Member"

type ResultsBreakdown = {
  threats: number
  noise: number
}

type KeywordEntry = {
  id: string
  value: string
  matchType: "Exact" | "Fuzzy" | "Regex"
  frequency: ScanFrequency
  customTime?: string
  status: KeywordStatus
  keywordType?: "Keyword" | "Phrase" | "Permutation"
  ruleType?: "Keyword" | "Regex"
  sensitive?: boolean
  updatedAt?: string
  organization?: string
  addedBy?: AddedBy
  resultsBreakdown?: ResultsBreakdown
  legitAppUrl?: string
  hash?: string
  location?: string
  imageUrl?: string
  /** Per-platform scan frequency (Brand Impersonation). Key = platform id, value = 1h|4h|12h|1d|1w|1m|1q */
  scanConfig?: Record<string, string>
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
  name: string
  title: string
  email: string
  organization?: string
  addedBy?: AddedBy
  nameVariants: VvipKeyword[]
  nicknames: VvipKeyword[]
  aliases: VvipKeyword[]
  platforms: string[]
  socialProfiles: SocialProfileEntry[]
  images: string[]
  status: KeywordStatus
  updatedAt?: string
  /** Per-platform scan frequency. Key = platform id, value = 1h|4h|12h|1d|1w|1m|1q */
  scanConfig?: Record<string, string>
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
    key: "leaks",
    label: "Leaks",
    description: "Keywords used to detect leaked credentials and sensitive data.",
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
    "": "leaks",
    Hostnames: "leaks",
    Bins: "leaks",
  },
  "Logos": {
    "": "logos",
    "Logo Variants": "logos",
  },
}

const identifierSections: IdentifierSection[] = [
  {
    label: "Domain Watch",
    icon: Globe,
    description: "Monitor suspicious domains that imitate brand infrastructure.",
    subsections: ["Keywords", "Regex Patterns"],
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
    subsections: ["Hostnames", "Bins"],
  },
  {
    label: "Logos",
    icon: Image,
    description: "Manage brand logos for detection.",
    subsections: ["Logo Variants"],
  },
]

const initialKeywords: Record<string, KeywordEntry[]> = {
  "brand-impersonation": [
    {
      id: "kw-101",
      value: "brand support live",
      matchType: "Exact",
      frequency: "Every Hour",
      status: "Active",
      updatedAt: "2025-09-20",
      organization: "Acme Corp",
      addedBy: "Member",
      resultsBreakdown: { threats: 12, noise: 3 },
    },
    {
      id: "kw-102",
      value: "brand verification center",
      matchType: "Fuzzy",
      frequency: "Daily",
      status: "Under Review",
      updatedAt: "2025-09-19",
      organization: "Acme Corp",
      addedBy: "System",
      resultsBreakdown: { threats: 5, noise: 8 },
    },
  ],
  phishing: [
    {
      id: "kw-201",
      value: "account verification required",
      matchType: "Fuzzy",
      frequency: "Every Hour",
      status: "Active",
      keywordType: "Phrase",
      updatedAt: "2025-09-18",
      organization: "Acme Corp",
      addedBy: "Member",
      resultsBreakdown: { threats: 24, noise: 6 },
    },
  ],
  "cloned-sites": [
    {
      id: "kw-301",
      value: "secure brand login",
      matchType: "Exact",
      frequency: "Daily",
      status: "Active",
      keywordType: "Phrase",
      updatedAt: "2025-09-17",
      organization: "Acme Corp",
      addedBy: "Member",
      resultsBreakdown: { threats: 2, noise: 1 },
    },
  ],
  "impersonated-domains": [
    {
      id: "kw-501",
      value: "securebrand",
      matchType: "Exact",
      frequency: "Every Hour",
      status: "Active",
      ruleType: "Keyword",
      sensitive: true,
      updatedAt: "2025-09-19",
      organization: "Acme Corp",
      addedBy: "Member",
      resultsBreakdown: { threats: 8, noise: 2 },
    },
    {
      id: "kw-502",
      value: "brand-(login|verify)",
      matchType: "Exact",
      frequency: "Daily",
      status: "Active",
      ruleType: "Regex",
      updatedAt: "2025-09-18",
      organization: "Acme Corp",
      addedBy: "System",
      resultsBreakdown: { threats: 4, noise: 5 },
    },
  ],
  leaks: [
    {
      id: "kw-401",
      value: "brand employee credentials",
      matchType: "Regex",
      frequency: "Weekly",
      status: "Inactive",
      updatedAt: "2025-09-16",
      organization: "Acme Corp",
      addedBy: "Member",
      resultsBreakdown: { threats: 1, noise: 0 },
    },
  ],
  "rogue-apps": [
    {
      id: "kw-ra-1",
      value: "com.brand.official.app",
      matchType: "Exact",
      frequency: "Daily",
      status: "Active",
      updatedAt: "2025-09-15",
      organization: "Acme Corp",
      addedBy: "Member",
      legitAppUrl: "https://play.google.com/store/apps/details?id=com.brand.official",
    },
  ],
  logos: [
    {
      id: "kw-logo-1",
      value: "primary-logo-variant",
      matchType: "Exact",
      frequency: "Weekly",
      status: "Active",
      updatedAt: "2025-09-14",
      organization: "Acme Corp",
      addedBy: "Member",
      hash: "sha256:a1b2c3d4e5f6...",
    },
  ],
  "malicious-sites-titles": [],
  "malicious-sites-phrases": [],
  "malicious-sites-favicons": [],
  "exposed-dev-profiles": [],
}

const initialVvipProfiles: VvipProfile[] = [
  {
    id: "vvip-101",
    name: "Rania Salman",
    title: "Chief Executive Officer",
    email: "rania.salman@example.com",
    organization: "Acme Corp",
    addedBy: "Member",
    nameVariants: [
      { id: "nv-1", value: "Rania Salman", frequency: "Hourly" },
      { id: "nv-2", value: "R. Salman", frequency: "Daily" },
    ],
    nicknames: [{ id: "nn-1", value: "Rania S.", frequency: "Daily" }],
    aliases: [{ id: "al-1", value: "Rania CEO", frequency: "Weekly" }],
    platforms: ["LinkedIn", "X", "Instagram"],
    socialProfiles: [
      { id: "sp-1", platform: "LinkedIn", url: "https://linkedin.com/in/raniasalman" },
      { id: "sp-2", platform: "X", url: "https://x.com/raniasalman" },
    ],
    images: ["ceo-profile-1.png", "ceo-profile-2.png"],
    status: "Active",
    updatedAt: "2025-09-18",
  },
]

const formatFrequency = (frequency: ScanFrequency, customTime?: string) => {
  if (frequency !== "Custom") return frequency
  return customTime ? `Custom @ ${customTime}` : "Custom"
}

const isRegexPatternValid = (value: string) => {
  if (!value.trim()) return false
  try {
    new RegExp(value)
    return true
  } catch {
    return false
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

export default function IdentifiersPage() {
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()

  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter((org) => selectedOrganizations.includes(org.id))
    }
    if (selectedOrganizationId) {
      return organizations.filter((org) => org.id === selectedOrganizationId)
    }
    return organizations
  }, [organizations, selectedOrganizations, selectedOrganizationId])

  const [activeSection, setActiveSection] = useState(identifierSections[0].label)
  const initialSubsection = identifierSections[0].subsections.length > 0 
    ? identifierSections[0].subsections[0] 
    : ""
  const [activeSubsection, setActiveSubsection] = useState(initialSubsection)
  const [keywordStore, setKeywordStore] = useState(initialKeywords)
  const [vvipProfiles, setVvipProfiles] = useState(initialVvipProfiles)
  const [keywordSearch, setKeywordSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<KeywordStatus | "all">("all")
  const [addedByFilter, setAddedByFilter] = useState<AddedBy | "all">("all")
  const [matchTypeFilter, setMatchTypeFilter] = useState<"all" | "Exact" | "Fuzzy">("all")
  const [dateRangePreset, setDateRangePreset] = useState("Last 30 days")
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
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [vvipModalOpen, setVvipModalOpen] = useState(false)
  const [editingVvipId, setEditingVvipId] = useState<string | null>(null)
  const [vvipForm, setVvipForm] = useState({
    name: "",
    title: "",
    email: "",
    organization: "",
    addedBy: "Member" as AddedBy,
    nameVariants: [] as VvipKeyword[],
    nicknames: [] as VvipKeyword[],
    aliases: [] as VvipKeyword[],
    platforms: [] as string[],
    socialProfiles: [] as SocialProfileEntry[],
    images: [] as string[],
    status: "Active" as KeywordStatus,
  })
  const [scanConfigModalOpen, setScanConfigModalOpen] = useState(false)
  const [scanConfigTarget, setScanConfigTarget] = useState<{ type: "keyword" | "vvip"; id: string } | null>(null)
  const [scanConfigForm, setScanConfigForm] = useState<Record<string, string>>({})
  /** Per-section (incident type) active/paused override; used by the top-right toggle. */
  const [sectionStatusOverrides, setSectionStatusOverrides] = useState<Record<string, "Active" | "Paused">>({})

  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [subscriptionId, setSubscriptionId] = useState<number | null>(null)
  const [vvipProfileBalance, setVvipProfileBalance] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string; subscriptionId?: number }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const data = res.data as { userType?: string; subscriptionId?: number }
      setProfileUserType(data?.userType ?? null)
      setSubscriptionId(data?.subscriptionId ?? null)
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (profileUserType?.toLowerCase() !== "client" || subscriptionId == null) {
      setVvipProfileBalance(null)
      return
    }
    let cancelled = false
    apiClient.get<Array<{ creditType?: string; balance?: number; remaining?: number }>>(`/subscriptions/${subscriptionId}/credits/balances`).then((res) => {
      if (cancelled || res.error || !Array.isArray(res.data)) return
      const vvip = res.data.find(
        (b) => (b.creditType ?? "").toLowerCase() === "vvip_profile"
      )
      const rem = vvip?.remaining ?? vvip?.balance
      setVvipProfileBalance(typeof rem === "number" ? rem : 0)
    })
    return () => { cancelled = true }
  }, [profileUserType, subscriptionId])

  const isInternalUser = profileUserType != null && String(profileUserType).toLowerCase() === "internal"
  const canEditIdentifiers = isInternalUser
  const canAddVvipProfile = isInternalUser || (vvipProfileBalance != null && vvipProfileBalance > 0)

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
      const sectionMap = sectionToIncidentTypeMap[section.label]
      if (!sectionMap) {
        out[section.label] = "Active"
        continue
      }
      const typeKeys = [...new Set(Object.values(sectionMap))]
      const statuses = typeKeys.map((typeKey) => {
        const config = incidentTypeConfigs.find((t) => t.key === typeKey)
        return sectionStatusOverrides[typeKey] ?? config?.status ?? "Active"
      })
      out[section.label] = statuses.some((s) => s === "Active") ? "Active" : "Paused"
    }
    return out
  }, [sectionStatusOverrides])

  const isVvip = activeType === "vvip-impersonation"
  const isBrandImpersonation = activeType === "brand-impersonation"
  const supportsKeywordTypes = activeType === "phishing" || activeType === "cloned-sites"
  const isDomainImpersonation = activeType === "impersonated-domains"
  const isDomainWatchKeywordsTab = activeSection === "Domain Watch" && resolvedActiveSubsection === "Keywords"
  const isDomainWatchRegexTab = activeSection === "Domain Watch" && resolvedActiveSubsection === "Regex Patterns"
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
  const isLeaks = activeType === "leaks"
  const isLeaksHostnames = activeSection === "Leaks" && resolvedActiveSubsection === "Hostnames"
  const isLeaksBins = activeSection === "Leaks" && resolvedActiveSubsection === "Bins"
  const showsLocationColumn = isFakeAds || isFakeLocation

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
    const days = dateRangePreset === "Last 7 days" ? 7 : dateRangePreset === "Last 90 days" ? 90 : 30
    const start = new Date(latest)
    start.setDate(latest.getDate() - days)
    const format = (date: Date) => date.toISOString().slice(0, 10)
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

  const openKeywordModal = (entry?: KeywordEntry) => {
    if (entry) {
      setEditingKeywordId(entry.id)
      setKeywordForm(entry)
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
        status: "Active",
        keywordType: "Keyword",
        ruleType: defaultRuleType,
        sensitive: false,
        organization: defaultOrg,
        addedBy: "Member",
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

  const saveKeyword = () => {
    const bulkValues = keywordBulkInput
      .split(/[\n,]+/)
      .map((value) => value.trim())
      .filter(Boolean)
    const values = editingKeywordId ? [keywordForm.value.trim()] : bulkValues.length ? bulkValues : [keywordForm.value.trim()]
    if (!values[0]) {
      const requiredLabel =
        activeSection === "Data Exposure"
          ? isDataExposureDevProfiles
            ? "Profile URL required"
            : "Keyword required"
          : isMaliciousSitesTitles
            ? "Title required"
            : isMaliciousSitesPhrases
              ? "Phrase required"
              : isMaliciousSitesFavicons
                ? "Hash required"
                : isRogueApps
                  ? "Package required"
                  : isLeaksHostnames
                    ? "Hostname required"
                    : isLeaksBins
                      ? "Bin required"
                      : isLogos
                        ? "Variant name required"
                        : isDomainWatchRegexTab
                          ? "Regex required"
                          : "Keyword required"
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
                    ? "Enter a hostname."
                    : isLeaksBins
                      ? "Enter a bin number."
                      : isLogos
                        ? "Enter a name for this logo variant."
                        : isDomainWatchRegexTab
                          ? "Enter a regex pattern."
                          : "Enter a keyword value."
      toast({ title: requiredLabel, description: requiredDesc })
      return
    }
    if (keywordForm.frequency === "Custom" && !keywordForm.customTime) {
      toast({ title: "Custom time required", description: "Set a time for custom frequency." })
      return
    }
    const now = new Date().toISOString().slice(0, 10)
    const baseEntry = {
      ...keywordForm,
      keywordType: supportsKeywordTypes ? keywordForm.keywordType : "Keyword",
      ruleType: isDomainImpersonation ? keywordForm.ruleType : undefined,
      sensitive: isDomainImpersonation ? keywordForm.sensitive : undefined,
      matchType: isDomainImpersonation && keywordForm.ruleType === "Regex" ? "Regex" : keywordForm.matchType,
      updatedAt: now,
      addedBy: (editingKeywordId ? keywordForm.addedBy : "Member") as AddedBy,
      organization: keywordForm.organization || undefined,
      resultsBreakdown: keywordForm.resultsBreakdown,
      legitAppUrl: isRogueApps ? keywordForm.legitAppUrl : undefined,
      hash: isLogos ? keywordForm.hash : undefined,
      location: showsLocationColumn ? keywordForm.location : undefined,
      imageUrl: isLogos ? keywordForm.imageUrl : undefined,
      scanConfig: isBrandImpersonation ? keywordForm.scanConfig : undefined,
    }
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
                  ? "Hostname saved"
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
                  ? "Hostname updated."
                  : isLeaksBins
                    ? "Bin updated."
                    : isLogos
                      ? "Logo variant updated."
                      : isDomainImpersonation && keywordForm.ruleType === "Regex"
                        ? "Regex pattern updated."
                        : "Keyword updated for this incident type."
    const applySave = (logoDataUrl?: string) => {
      const entryWithImage = logoDataUrl
        ? { ...baseEntry, imageUrl: logoDataUrl }
        : baseEntry
      const nextEntries = values.map((value, index) => ({
        ...entryWithImage,
        id: editingKeywordId ?? `kw-${Date.now()}-${index}`,
        value,
      }))
      setKeywordStore((prev) => ({
        ...prev,
        [activeType]: editingKeywordId
          ? prev[activeType].map((item) => (item.id === editingKeywordId ? nextEntries[0] : item))
          : [...nextEntries, ...(prev[activeType] ?? [])],
      }))
      setKeywordModalOpen(false)
      setLogoFile(null)
      if (logoPreviewUrl) {
        URL.revokeObjectURL(logoPreviewUrl)
        setLogoPreviewUrl(null)
      }
      toast({ title: savedLabel, description: savedDesc })
    }
    if (isLogos && logoFile) {
      const reader = new FileReader()
      reader.onload = () => applySave(reader.result as string)
      reader.readAsDataURL(logoFile)
    } else {
      applySave()
    }
  }

  const removeKeyword = (entryId: string) => {
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: prev[activeType].filter((entry) => entry.id !== entryId),
    }))
    toast({ title: "Keyword removed", description: "Keyword removed from this incident type." })
  }

  const updateKeywordStatus = (entryId: string, status: KeywordStatus) => {
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: prev[activeType].map((entry) =>
        entry.id === entryId ? { ...entry, status } : entry,
      ),
    }))
  }

  const approveKeyword = (entryId: string) => {
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: prev[activeType].map((entry) =>
        entry.id === entryId ? { ...entry, status: "Active" as KeywordStatus } : entry,
      ),
    }))
    toast({ title: "Keyword approved", description: "Status set to Active." })
  }

  const updateVvipProfileStatus = (profileId: string, status: KeywordStatus) => {
    setVvipProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, status } : p)),
    )
  }

  const approveVvipProfile = (profileId: string) => {
    setVvipProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, status: "Active" as KeywordStatus } : p)),
    )
    toast({ title: "Profile approved", description: "Status set to Active." })
  }

  const openVvipModal = (profile?: VvipProfile) => {
    if (profile) {
      setEditingVvipId(profile.id)
      setVvipForm({
        name: profile.name,
        title: profile.title,
        email: profile.email ?? "",
        organization: profile.organization ?? "",
        addedBy: profile.addedBy ?? "Member",
        nameVariants: profile.nameVariants,
        nicknames: profile.nicknames,
        aliases: profile.aliases,
        platforms: profile.platforms,
        socialProfiles: profile.socialProfiles ?? [],
        images: profile.images,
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
        addedBy: "Member",
        nameVariants: [],
        nicknames: [],
        aliases: [],
        platforms: [],
        socialProfiles: [],
        images: [],
        status: "Active",
      })
    }
    setVvipModalOpen(true)
  }

  const addVvipKeyword = (field: "nameVariants" | "nicknames" | "aliases") => {
    setVvipForm((prev) => ({
      ...prev,
      [field]: [...prev[field], { id: `kw-${Date.now()}`, value: "", frequency: "Daily", customTime: "" }],
    }))
  }

  const updateVvipKeyword = (
    field: "nameVariants" | "nicknames" | "aliases",
    id: string,
    changes: Partial<VvipKeyword>,
  ) => {
    setVvipForm((prev) => ({
      ...prev,
      [field]: prev[field].map((item) => (item.id === id ? { ...item, ...changes } : item)),
    }))
  }

  const removeVvipKeyword = (field: "nameVariants" | "nicknames" | "aliases", id: string) => {
    setVvipForm((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item.id !== id),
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
      const keywordList = keywordStore["brand-impersonation"] ?? []
      const entry = keywordList.find((e) => e.id === id)
      setScanConfigForm(entry?.scanConfig ? { ...entry.scanConfig } : {})
    } else {
      const profile = vvipProfiles.find((p) => p.id === id)
      setScanConfigForm(profile?.scanConfig ? { ...profile.scanConfig } : {})
    }
    setScanConfigModalOpen(true)
  }

  const saveScanConfig = () => {
    if (!scanConfigTarget) return
    if (scanConfigTarget.type === "keyword") {
      setKeywordStore((prev) => ({
        ...prev,
        "brand-impersonation": (prev["brand-impersonation"] ?? []).map((entry) =>
          entry.id === scanConfigTarget.id ? { ...entry, scanConfig: { ...scanConfigForm } } : entry,
        ),
      }))
    } else {
      setVvipProfiles((prev) =>
        prev.map((p) =>
          p.id === scanConfigTarget.id ? { ...p, scanConfig: { ...scanConfigForm } } : p,
        )
      )
    }
    setScanConfigModalOpen(false)
    setScanConfigTarget(null)
    toast({ title: "Scan configuration saved", description: "Platform scan frequencies updated for this record." })
  }

  const saveVvipProfile = () => {
    if (!vvipForm.name.trim() || !vvipForm.title.trim()) {
      toast({ title: "Missing fields", description: "Name and position are required." })
      return
    }
    const allKeywords = [...vvipForm.nameVariants, ...vvipForm.nicknames, ...vvipForm.aliases]
    if (allKeywords.some((keyword) => keyword.frequency === "Custom" && !keyword.customTime)) {
      toast({ title: "Custom time required", description: "Set a time for each custom frequency." })
      return
    }
    if (vvipForm.images.length === 0) {
      toast({ title: "Picture required", description: "Add at least one profile image." })
      return
    }
    const existingProfile = editingVvipId ? vvipProfiles.find((p) => p.id === editingVvipId) : null
    const nextProfile: VvipProfile = {
      id: editingVvipId ?? `vvip-${Date.now()}`,
      name: vvipForm.name.trim(),
      title: vvipForm.title.trim(),
      email: vvipForm.email.trim(),
      organization: vvipForm.organization?.trim() || undefined,
      addedBy: vvipForm.addedBy,
      nameVariants: vvipForm.nameVariants.filter((item) => item.value.trim()),
      nicknames: vvipForm.nicknames.filter((item) => item.value.trim()),
      aliases: vvipForm.aliases.filter((item) => item.value.trim()),
      platforms: vvipForm.platforms,
      socialProfiles: vvipForm.socialProfiles.filter((item) => item.platform.trim() || item.url.trim()),
      images: vvipForm.images,
      status: vvipForm.status,
      updatedAt: new Date().toISOString().slice(0, 10),
      scanConfig: existingProfile?.scanConfig,
    }
    setVvipProfiles((prev) =>
      editingVvipId ? prev.map((item) => (item.id === editingVvipId ? nextProfile : item)) : [nextProfile, ...prev],
    )
    setVvipModalOpen(false)
    toast({ title: "VVIP profile saved", description: "Profile updated for VVIP monitoring." })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-balance">Identifiers</h1>
        <p className="text-sm text-muted-foreground">Configure detection keywords per incident type.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <IdentifiersSidebar
          sections={identifierSections}
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
          sectionStatusByLabel={sectionStatusByLabel}
        />

        <Card className="border-border/70 bg-card/70">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-2xl">{activeConfig.label}</CardTitle>
                <p className="text-sm text-muted-foreground">{activeConfig.description}</p>
              </div>
              {canEditIdentifiers && (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{resolvedSectionStatus === "Active" ? "Active" : "Inactive"}</span>
                  <Switch
                    checked={resolvedSectionStatus === "Active"}
                    onCheckedChange={(checked) => {
                      const next = checked ? "Active" : "Paused"
                      setSectionStatusOverrides((prev) => ({ ...prev, [activeType]: next }))
                    }}
                  />
                </div>
              )}
            </div>
            
            {/* Subsection Tabs */}
            {availableSubsections.length > 0 && (
              <div className="flex items-center gap-2">
                <Tabs value={resolvedActiveSubsection} onValueChange={setActiveSubsection}>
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
                  Scan frequency defines how often identifiers are checked. Use every hour for critical
                  coverage, daily or weekly for routine monitoring, monthly for lighter checks, and custom for precision timing.
                </TooltipContent>
              </Tooltip>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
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
                  <SelectItem value="Last 7 days">Last 7 days</SelectItem>
                  <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                  <SelectItem value="Last 90 days">Last 90 days</SelectItem>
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
                  {filteredProfiles.map((profile) => (
                    <Card key={profile.id} className="border-2 border-border bg-muted/20 shadow-sm">
                      <CardContent className="p-4">
                        <div className="flex gap-6">
                          <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-muted/30 overflow-hidden md:h-44 md:w-44">
                            {profile.images.length > 0 ? (
                              <span className="text-center text-sm font-medium text-muted-foreground px-2 truncate w-full" title={profile.images[0]}>
                                {profile.images[0].replace(/\.[^.]+$/, "")}
                              </span>
                            ) : (
                              <Image className="h-16 w-16 text-muted-foreground md:h-20 md:w-20" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Keyword / name</p>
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
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 gap-1.5"
                                    onClick={() => openScanConfig("vvip", profile.id)}
                                  >
                                    <Settings2 className="h-3.5 w-3.5" />
                                    Configure
                                  </Button>
                                </div>
                              )}
                            </div>
                            <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              <p className="text-muted-foreground">
                                <span className="uppercase tracking-wide text-[10px]">Organization: </span>
                                <span className="text-foreground">{profile.organization ?? "—"}</span>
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
                            <div className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              {profile.email && (
                                <p className="text-muted-foreground truncate" title={profile.email}>
                                  <span className="uppercase tracking-wide text-[10px]">Email: </span>
                                  <span className="text-foreground">{profile.email}</span>
                                </p>
                              )}
                              {(profile.socialProfiles?.length ?? 0) > 0 && (
                                <div className="min-w-0">
                                  <p className="uppercase tracking-wide text-[10px] text-muted-foreground">Email Social Profiles: </p>
                                  <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                                    {profile.socialProfiles.map((sp) => (
                                      <a
                                        key={sp.id}
                                        href={sp.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline truncate max-w-[140px]"
                                        title={sp.url}
                                      >
                                        {sp.platform || sp.url}
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-1 border-t border-border/50">
                          {canEditIdentifiers && (
                            <>
                              {profile.status === "Under Review" && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/50" onClick={() => approveVvipProfile(profile.id)} aria-label="Approve">
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve</TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/50" onClick={() => openVvipModal(profile)} aria-label="Edit">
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
                                    className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50"
                                    onClick={() => {
                                      setVvipProfiles((prev) => prev.filter((item) => item.id !== profile.id))
                                      toast({ title: "Profile removed", description: "VVIP profile removed." })
                                    }}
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
                  ))}
                </div>
              </div>
            ) : isLogos ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">Logo Variants</p>
                  <Button size="sm" onClick={() => openKeywordModal()}>
                    Add Logo Variant
                  </Button>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredKeywords.map((entry) => (
                    <Card key={entry.id} className="border-2 border-border bg-muted/20 shadow-sm">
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
                              <span className="text-foreground">{entry.organization ?? "—"}</span>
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
                                {entry.status === "Active" ? "Active" : "Inactive"}
                              </span>
                              {canEditIdentifiers && (
                                <Switch
                                  checked={entry.status === "Active"}
                                  onCheckedChange={(checked) =>
                                    updateKeywordStatus(entry.id, checked ? "Active" : "Inactive")
                                  }
                                />
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-2">
                          {canEditIdentifiers && (
                            <>
                              {entry.status === "Under Review" && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/50" onClick={() => approveKeyword(entry.id)} aria-label="Approve">
                                      <CheckCircle className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Approve</TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/50" onClick={() => openKeywordModal(entry)} aria-label="Edit">
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50" onClick={() => removeKeyword(entry.id)} aria-label="Remove">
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
              </div>
            ) : (
              <div className="space-y-4">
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
                  <Button size="sm" onClick={() => openKeywordModal()}>
                    {activeSection === "Data Exposure"
                      ? isDataExposureDevProfiles
                        ? "Add Profile"
                        : "Add Keyword"
                      : activeSection === "Fake Ads"
                        ? "Add Keyword"
                        : isLeaksHostnames
                          ? "Add Hostname"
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
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="text-xs text-muted-foreground">
                        <TableHead>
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
                                    ? "Hostname"
                                    : isLeaksBins
                                      ? "Bin number"
                                      : isDomainWatchRegexTab
                                        ? "Regex"
                                        : isRogueApps
                                          ? "Package"
                                          : "Keyword"}
                        </TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Added By</TableHead>
                        {showsLocationColumn && <TableHead>Location</TableHead>}
                        {isRogueApps && <TableHead>Legit App URL</TableHead>}
                        {supportsKeywordTypes && <TableHead>Entry Type</TableHead>}
                        {isDomainImpersonation && <TableHead>Match Type</TableHead>}
                        {!supportsKeywordTypes && !isDomainImpersonation && !isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && <TableHead>Match Type</TableHead>}
                        <TableHead>Results Breakdown</TableHead>
                        <TableHead className="w-0">Signal</TableHead>
                        {isBrandImpersonation ? (
                          <TableHead>Scan Frequency per platform</TableHead>
                        ) : (
                          <TableHead>Scan Frequency</TableHead>
                        )}
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredKeywords.map((entry) => {
                        const signal = getResultSignal(entry)
                        const config = signal ? signalConfig[signal] : null
                        return (
                        <TableRow
                          key={entry.id}
                          className="text-sm"
                        >
                          <TableCell className="font-mono text-xs text-foreground">{entry.value}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.organization ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.addedBy ?? "—"}
                          </TableCell>
                          {showsLocationColumn && (
                            <TableCell className="text-xs text-muted-foreground">
                              {entry.location ?? "—"}
                            </TableCell>
                          )}
                          {isRogueApps && (
                            <TableCell className="text-xs text-muted-foreground max-w-[140px] truncate" title={entry.legitAppUrl}>
                              {entry.legitAppUrl ?? "—"}
                            </TableCell>
                          )}
                          {supportsKeywordTypes && (
                            <TableCell>
                              <Badge variant="outline">{entry.keywordType ?? "Keyword"}</Badge>
                            </TableCell>
                          )}
                          {isDomainImpersonation && (
                            <TableCell>{entry.matchType === "Regex" ? "Exact" : entry.matchType}</TableCell>
                          )}
                          {!supportsKeywordTypes && !isDomainImpersonation && !isFakeAds && !isFakeLocation && !isLeaks && !isRogueApps && <TableCell>{entry.matchType}</TableCell>}
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.resultsBreakdown
                              ? `${entry.resultsBreakdown.threats} threats / ${entry.resultsBreakdown.noise} noise`
                              : "—"}
                          </TableCell>
                          <TableCell className="w-0">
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
                          {isBrandImpersonation ? (
                            <TableCell>
                              {canEditIdentifiers ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 gap-1.5"
                                  onClick={() => openScanConfig("keyword", entry.id)}
                                >
                                  <Settings2 className="h-3.5 w-3.5" />
                                  Configure
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">{formatFrequency(entry.frequency, entry.customTime)}</span>
                              )}
                            </TableCell>
                          ) : (
                            <TableCell>{formatFrequency(entry.frequency, entry.customTime)}</TableCell>
                          )}
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {entry.status === "Active" ? "Active" : "Inactive"}
                              </span>
                              {canEditIdentifiers && (
                                <Switch
                                  checked={entry.status === "Active"}
                                  onCheckedChange={(checked) =>
                                    updateKeywordStatus(entry.id, checked ? "Active" : "Inactive")
                                  }
                                />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.updatedAt ?? "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {canEditIdentifiers ? (
                              <div className="flex justify-end gap-2">
                                {entry.status === "Under Review" && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/50" onClick={() => approveKeyword(entry.id)} aria-label="Approve">
                                        <CheckCircle className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Approve</TooltipContent>
                                  </Tooltip>
                                )}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/50" onClick={() => openKeywordModal(entry)} aria-label="Edit">
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Edit</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50" onClick={() => removeKeyword(entry.id)} aria-label="Remove">
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Remove</TooltipContent>
                                </Tooltip>
                              </div>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      )})}
                      {filteredKeywords.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={
                              10 +
                              (showsLocationColumn ? 1 : 0) +
                              (isRogueApps ? 1 : 0)
                            }
                            className="py-6 text-center text-xs text-muted-foreground"
                          >
                            No keywords configured for this incident type.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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
                              ? "Edit Hostname"
                              : "Add Hostname"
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
                            ? "Hostname"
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
              <Input
                value={keywordForm.value}
                onChange={(event) => setKeywordForm((prev) => ({ ...prev, value: event.target.value }))}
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
              </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                <SearchableOrganizationSelect
                  value={keywordForm.organization ?? ""}
                  onValueChange={(value) => setKeywordForm((prev) => ({ ...prev, organization: value }))}
                  organizations={availableOrganizations}
                  placeholder="Select organization"
                  valueBy="name"
                />
              </div>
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
            {supportsKeywordTypes && !editingKeywordId && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bulk Paste</p>
                <Textarea
                  value={keywordBulkInput}
                  onChange={(event) => setKeywordBulkInput(event.target.value)}
                  placeholder="Paste keywords, phrases, or permutations (one per line)"
                  rows={3}
                />
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {supportsKeywordTypes && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Entry Type</p>
                  <Select
                    value={keywordForm.keywordType}
                    onValueChange={(value: KeywordEntry["keywordType"]) =>
                      setKeywordForm((prev) => ({ ...prev, keywordType: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {keywordTypeOptions.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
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
                    value={keywordForm.matchType === "Regex" ? "Exact" : keywordForm.matchType}
                    onValueChange={(value: KeywordEntry["matchType"]) =>
                      setKeywordForm((prev) => ({ ...prev, matchType: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Exact">Exact</SelectItem>
                      <SelectItem value="Fuzzy">Fuzzy</SelectItem>
                      {!isDomainImpersonation && <SelectItem value="Regex">Regex</SelectItem>}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!isLogos && !isBrandImpersonation && (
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
                        onChange={(event) => setKeywordForm((prev) => ({ ...prev, customTime: event.target.value }))}
                        className="h-9"
                      />
                    </div>
                  )}
                </>
              )}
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
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setKeywordModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveKeyword}>Save</Button>
            </div>
          </div>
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
                <Input
                  value={vvipForm.name}
                  onChange={(event) => setVvipForm((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="Name"
                />
                <Input
                  value={vvipForm.title}
                  onChange={(event) => setVvipForm((prev) => ({ ...prev, title: event.target.value }))}
                  placeholder="Position"
                />
                <Input
                  value={vvipForm.email}
                  onChange={(event) => setVvipForm((prev) => ({ ...prev, email: event.target.value }))}
                  placeholder="Email"
                  type="email"
                  className="md:col-span-2"
                />
                <SearchableOrganizationSelect
                  value={vvipForm.organization}
                  onValueChange={(value) => setVvipForm((prev) => ({ ...prev, organization: value }))}
                  organizations={availableOrganizations}
                  placeholder="Select organization"
                  valueBy="name"
                />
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
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Social Profiles</p>
                <Button size="sm" variant="outline" className="bg-transparent" onClick={addSocialProfile}>
                  Add
                </Button>
              </div>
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
                  <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    No social profiles yet.
                  </div>
                )}
              </div>
            </div>

            {(["nameVariants", "nicknames", "aliases"] as const).map((field) => (
              <div key={field} className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {field === "nameVariants" ? "Name Variants" : field === "nicknames" ? "Nicknames" : "Aliases"}
                  </p>
                  <Button size="sm" variant="outline" className="bg-transparent" onClick={() => addVvipKeyword(field)}>
                    Add
                  </Button>
                </div>
                <div className="space-y-2">
                  {vvipForm[field].map((keyword) => (
                    <div key={keyword.id} className="flex flex-wrap items-center gap-2">
                      <Input
                        value={keyword.value}
                        onChange={(event) => updateVvipKeyword(field, keyword.id, { value: event.target.value })}
                        placeholder="Keyword"
                        className="flex-1"
                      />
                      <Select
                        value={keyword.frequency}
                        onValueChange={(value: VvipKeyword["frequency"]) =>
                          updateVvipKeyword(field, keyword.id, { frequency: value })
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
                            updateVvipKeyword(field, keyword.id, { customTime: event.target.value })
                          }
                          className="h-9 w-28"
                        />
                      )}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-950/50" onClick={() => removeVvipKeyword(field, keyword.id)} aria-label="Remove">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Remove</TooltipContent>
                      </Tooltip>
                    </div>
                  ))}
                  {vvipForm[field].length === 0 && (
                    <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                      No entries yet.
                    </div>
                  )}
                </div>
              </div>
            ))}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Picture</p>
              <p className="text-xs text-muted-foreground">First image is used as the primary profile picture.</p>
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) =>
                  setVvipForm((prev) => ({
                    ...prev,
                    images: Array.from(event.target.files || []).map((file) => file.name),
                  }))
                }
              />
              <div className="flex flex-wrap gap-2">
                {vvipForm.images.map((image, idx) => (
                  <div key={image} className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/10 px-2 py-1 text-xs">
                    <Image className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    {image}
                    {idx === 0 && <span className="text-muted-foreground">(primary)</span>}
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

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setVvipModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={saveVvipProfile}>Save Profile</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={scanConfigModalOpen} onOpenChange={setScanConfigModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Scan configuration</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Set how often to scan each platform for this record. Intervals: 1h, 4h, 12h, 1d, 1w, 1m, 1q.
          </p>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {SCAN_PLATFORMS.map((platform) => (
              <div key={platform.id} className="flex items-center justify-between gap-4 rounded-lg border border-border/70 px-3 py-2">
                <span className="text-sm font-medium">{platform.label}</span>
                <Select
                  value={scanConfigForm[platform.id] ?? ""}
                  onValueChange={(value) =>
                    setScanConfigForm((prev) => ({ ...prev, [platform.id]: value }))
                  }
                >
                  <SelectTrigger className="w-24">
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORM_FREQUENCY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setScanConfigModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveScanConfig}>Save</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
