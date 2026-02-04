"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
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
  TriangleAlert,
} from "lucide-react"
import { IdentifiersSidebar, type IdentifierSection } from "./components/IdentifiersSidebar"

type ScanFrequency = "Every Hour" | "Daily" | "Weekly" | "Monthly" | "Custom"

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
  nameVariants: VvipKeyword[]
  nicknames: VvipKeyword[]
  aliases: VvipKeyword[]
  platforms: string[]
  socialProfiles: SocialProfileEntry[]
  images: string[]
  status: KeywordStatus
  updatedAt?: string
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
      matchType: "Regex",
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
  const [vvipModalOpen, setVvipModalOpen] = useState(false)
  const [editingVvipId, setEditingVvipId] = useState<string | null>(null)
  const [vvipForm, setVvipForm] = useState({
    name: "",
    title: "",
    email: "",
    nameVariants: [] as VvipKeyword[],
    nicknames: [] as VvipKeyword[],
    aliases: [] as VvipKeyword[],
    platforms: [] as string[],
    socialProfiles: [] as SocialProfileEntry[],
    images: [] as string[],
    status: "Active" as KeywordStatus,
  })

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
  const keywords = keywordStore[activeType] ?? []
  const isVvip = activeType === "vvip-impersonation"
  const supportsKeywordTypes = activeType === "phishing" || activeType === "cloned-sites"
  const isDomainImpersonation = activeType === "impersonated-domains"
  const isRogueApps = activeType === "rogue-apps"
  const isLogos = activeType === "logos"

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
      const matchesMatchType = matchTypeFilter === "all" || entry.matchType === matchTypeFilter
      const entryDate = entry.updatedAt ? new Date(entry.updatedAt) : null
      const matchesDate =
        !entryDate || (entryDate >= new Date(dateRange.from) && entryDate <= new Date(dateRange.to))
      return matchesStatus && matchesSearch && matchesAddedBy && matchesMatchType && matchesDate
    })
  }, [addedByFilter, dateRange.from, dateRange.to, isVvip, keywordSearch, keywords, matchTypeFilter, statusFilter])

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
      setKeywordForm({
        id: "",
        value: "",
        matchType: "Exact",
        frequency: "Daily",
        customTime: "",
        status: "Active",
        keywordType: "Keyword",
        ruleType: "Keyword",
        sensitive: false,
        organization: "",
        addedBy: "Member",
        resultsBreakdown: undefined,
        legitAppUrl: "",
        hash: "",
      })
    }
    setKeywordBulkInput("")
    setKeywordModalOpen(true)
  }

  const saveKeyword = () => {
    const bulkValues = keywordBulkInput
      .split(/[\n,]+/)
      .map((value) => value.trim())
      .filter(Boolean)
    const values = editingKeywordId ? [keywordForm.value.trim()] : bulkValues.length ? bulkValues : [keywordForm.value.trim()]
    if (!values[0]) {
      toast({ title: "Keyword required", description: "Enter a keyword value." })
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
    }
    const nextEntries = values.map((value, index) => ({
      ...baseEntry,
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
    toast({ title: "Keyword saved", description: "Keyword updated for this incident type." })
  }

  const removeKeyword = (entryId: string) => {
    setKeywordStore((prev) => ({
      ...prev,
      [activeType]: prev[activeType].filter((entry) => entry.id !== entryId),
    }))
    toast({ title: "Keyword removed", description: "Keyword removed from this incident type." })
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
      setVvipForm({
        name: "",
        title: "",
        email: "",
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
    const nextProfile: VvipProfile = {
      id: editingVvipId ?? `vvip-${Date.now()}`,
      name: vvipForm.name.trim(),
      title: vvipForm.title.trim(),
      email: vvipForm.email.trim(),
      nameVariants: vvipForm.nameVariants.filter((item) => item.value.trim()),
      nicknames: vvipForm.nicknames.filter((item) => item.value.trim()),
      aliases: vvipForm.aliases.filter((item) => item.value.trim()),
      platforms: vvipForm.platforms,
      socialProfiles: vvipForm.socialProfiles.filter((item) => item.platform.trim() || item.url.trim()),
      images: vvipForm.images,
      status: vvipForm.status,
      updatedAt: new Date().toISOString().slice(0, 10),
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
        />

        <Card className="border-border/70 bg-card/70">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-2xl">{activeConfig.label}</CardTitle>
                <p className="text-sm text-muted-foreground">{activeConfig.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">Active</span>
                <Switch checked={activeConfig.status === "Active"} />
              </div>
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
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
                    <span className="rounded-full border border-border/70 px-2 py-0.5">i</span>
                    Frequency guidance
                  </button>
                </TooltipTrigger>
                <TooltipContent>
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
                  <Button size="sm" onClick={() => openVvipModal()}>
                    Add VVIP Profile
                  </Button>
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredProfiles.map((profile) => (
                    <Card key={profile.id} className="border-2 border-border bg-muted/20 shadow-sm">
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-muted/30 overflow-hidden">
                              {profile.images.length > 0 ? (
                                <span className="text-xs font-medium text-muted-foreground truncate px-1" title={profile.images[0]}>
                                  {profile.images[0].replace(/\.[^.]+$/, "")}
                                </span>
                              ) : (
                                <Image className="h-5 w-5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">{profile.name}</p>
                              <p className="text-xs text-muted-foreground truncate" title={profile.title}>
                                {profile.title}
                              </p>
                            </div>
                          </div>
                          <Badge variant="outline">{profile.status}</Badge>
                        </div>
                        {profile.email && (
                          <p className="text-xs text-muted-foreground truncate" title={profile.email}>
                            <span className="uppercase tracking-wide text-[10px]">Email: </span>
                            <span className="text-foreground">{profile.email}</span>
                          </p>
                        )}
                        {(profile.socialProfiles?.length ?? 0) > 0 && (
                          <div className="space-y-1">
                            <p className="uppercase tracking-wide text-[10px] text-muted-foreground">Social Profiles</p>
                            <div className="flex flex-wrap gap-1">
                              {profile.socialProfiles.map((sp) => (
                                <a
                                  key={sp.id}
                                  href={sp.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-primary hover:underline truncate max-w-[120px]"
                                  title={sp.url}
                                >
                                  {sp.platform || sp.url}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                          <div>
                            <p className="uppercase tracking-wide text-[10px]">Keywords</p>
                            <p className="text-sm text-foreground">
                              {profile.nameVariants.length + profile.nicknames.length + profile.aliases.length}
                            </p>
                          </div>
                          <div>
                            <p className="uppercase tracking-wide text-[10px]">Picture</p>
                            <p className="text-sm text-foreground">{profile.images.length} image{profile.images.length !== 1 ? "s" : ""}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(profile.status === "Under Review" || profile.status === "Inactive") && (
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
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-muted/30 overflow-hidden">
                              <Image className="h-7 w-7 text-muted-foreground" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate" title={entry.value}>
                                {entry.value}
                              </p>
                              {entry.hash && (
                                <p className="font-mono text-xs text-muted-foreground truncate max-w-[180px]" title={entry.hash}>
                                  {entry.hash}
                                </p>
                              )}
                            </div>
                          </div>
                          <Badge variant="outline">{entry.status}</Badge>
                        </div>
                        <div className="space-y-1 text-xs text-muted-foreground">
                          {entry.organization && (
                            <p><span className="uppercase tracking-wide text-[10px]">Organization: </span><span className="text-foreground">{entry.organization}</span></p>
                          )}
                          <p>
                            <span className="uppercase tracking-wide text-[10px]">Added by: </span>
                            <span className="text-foreground">{entry.addedBy ?? "—"}</span>
                            {entry.updatedAt && <span className="text-foreground"> · {entry.updatedAt}</span>}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {(entry.status === "Under Review" || entry.status === "Inactive") && (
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
                  <p className="text-sm font-semibold text-foreground">Keywords</p>
                  <Button size="sm" onClick={() => openKeywordModal()}>
                    Add Keyword
                  </Button>
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="text-xs text-muted-foreground">
                        <TableHead>
                          {isRogueApps ? "Package" : "Keyword"}
                        </TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Added By</TableHead>
                        <TableHead>Date</TableHead>
                        {supportsKeywordTypes && <TableHead>Entry Type</TableHead>}
                        {isDomainImpersonation && <TableHead>Rule Type</TableHead>}
                        {!supportsKeywordTypes && !isDomainImpersonation && <TableHead>Match Type</TableHead>}
                        <TableHead>Results Breakdown</TableHead>
                        <TableHead className="w-0">Signal</TableHead>
                        <TableHead>Scan Frequency</TableHead>
                        {isDomainImpersonation && <TableHead>Validation</TableHead>}
                        {isRogueApps && <TableHead>Legit App URL</TableHead>}
                        <TableHead>Status</TableHead>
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
                          className={cn("text-sm", config?.rowClass)}
                        >
                          <TableCell className="font-mono text-xs text-foreground">{entry.value}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.organization ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.addedBy ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.updatedAt ?? "—"}
                          </TableCell>
                          {supportsKeywordTypes && (
                            <TableCell>
                              <Badge variant="outline">{entry.keywordType ?? "Keyword"}</Badge>
                            </TableCell>
                          )}
                          {isDomainImpersonation && (
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">{entry.ruleType ?? "Keyword"}</Badge>
                                {entry.ruleType === "Keyword" && entry.sensitive && (
                                  <Badge variant="secondary">Sensitive</Badge>
                                )}
                              </div>
                            </TableCell>
                          )}
                          {!supportsKeywordTypes && !isDomainImpersonation && <TableCell>{entry.matchType}</TableCell>}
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
                          <TableCell>{formatFrequency(entry.frequency, entry.customTime)}</TableCell>
                          {isDomainImpersonation && (
                            <TableCell>
                              {entry.ruleType === "Regex" ? (
                                <div className="flex items-center gap-2 text-xs">
                                  <span
                                    className={cn(
                                      "h-2 w-2 rounded-full",
                                      isRegexPatternValid(entry.value) ? "bg-emerald-400" : "bg-rose-400",
                                    )}
                                  />
                                  {isRegexPatternValid(entry.value) ? "Valid" : "Invalid"}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">N/A</span>
                              )}
                            </TableCell>
                          )}
                          {isRogueApps && (
                            <TableCell className="text-xs text-muted-foreground max-w-[140px] truncate" title={entry.legitAppUrl}>
                              {entry.legitAppUrl ?? "—"}
                            </TableCell>
                          )}
                          <TableCell>{entry.status}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {(entry.status === "Under Review" || entry.status === "Inactive") && (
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
                          </TableCell>
                        </TableRow>
                      )})}
                      {filteredKeywords.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={
                              10 +
                              (isDomainImpersonation ? 1 : 0) +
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

      <Dialog open={keywordModalOpen} onOpenChange={setKeywordModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingKeywordId ? "Edit Keyword" : "Add Keyword"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {isDomainImpersonation ? "Keyword / Pattern" : "Keyword"}
              </p>
              <Input
                value={keywordForm.value}
                onChange={(event) => setKeywordForm((prev) => ({ ...prev, value: event.target.value }))}
                placeholder="e.g. brand support login"
              />
              {isDomainImpersonation && keywordForm.ruleType === "Regex" && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      isRegexPatternValid(keywordForm.value) ? "bg-emerald-400" : "bg-rose-400",
                    )}
                  />
                  {isRegexPatternValid(keywordForm.value) ? "Regex looks valid" : "Regex needs review"}
                </div>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                <Input
                  value={keywordForm.organization ?? ""}
                  onChange={(event) => setKeywordForm((prev) => ({ ...prev, organization: event.target.value }))}
                  placeholder="e.g. Acme Corp"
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
              {isDomainImpersonation && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rule Type</p>
                  <div className="flex flex-wrap gap-2">
                    {(["Keyword", "Regex"] as const).map((option) => (
                      <Button
                        key={option}
                        type="button"
                        size="sm"
                        variant={keywordForm.ruleType === option ? "secondary" : "outline"}
                        className="bg-transparent"
                        onClick={() => setKeywordForm((prev) => ({ ...prev, ruleType: option }))}
                      >
                        {option}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {!supportsKeywordTypes && !isDomainImpersonation && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Match Type</p>
                  <Select
                    value={keywordForm.matchType}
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
                      <SelectItem value="Regex">Regex</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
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
            {isDomainImpersonation && keywordForm.ruleType === "Keyword" && (
              <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">Sensitive keyword</p>
                  <p className="text-xs text-muted-foreground">Highlight high-risk impersonation terms.</p>
                </div>
                <Switch
                  checked={Boolean(keywordForm.sensitive)}
                  onCheckedChange={(checked) => setKeywordForm((prev) => ({ ...prev, sensitive: checked }))}
                />
              </div>
            )}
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
    </div>
  )
}
