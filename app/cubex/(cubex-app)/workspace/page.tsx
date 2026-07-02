"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { store } from "@/store"
import { clearCache } from "@/store/slices/apiCacheSlice"
import { useDomainWatch } from "@/hooks/use-domain-watch"
import { useSocialMedia } from "@/hooks/use-social-media"
import { useDataExposure } from "@/hooks/use-data-exposure"
import { useMaliciousSites } from "@/hooks/use-malicious-sites"
import { useFakeAds } from "@/hooks/use-fake-ads"
import { useFakeHiring } from "@/hooks/use-fake-hiring"
import { useRogueApps } from "@/hooks/use-rogue-apps"
import { useLeadGeneration } from "@/hooks/use-lead-generation"
import { useEmailFraud } from "@/hooks/use-email-fraud"
import { useFakeLocation } from "@/hooks/use-fake-location"
import { useMalware } from "@/hooks/use-malware"
import { WorkspaceApiOptionsProvider } from "@/contexts/workspace-api-options"
import { apiClient } from "@/lib/api-client"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { extractArrayData } from "@/lib/api-utils"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import {
  addPromotedIncident,
  enablePreAuthorizationRules,
  getInitialIncidentStatus,
  normalizeIncidentType,
} from "@/lib/pre-authorization"
import {
  BadgeCheck,
  Bug,
  Globe,
  MailWarning,
  MapPin,
  Megaphone,
  Network,
  ShieldAlert,
  Smartphone,
  Users,
} from "lucide-react"
import { WorkspaceSidebar, type WorkspaceSection } from "./components/WorkspaceSidebar"
import { WorkspaceFilters } from "./components/WorkspaceFilters"
import { FindingTable } from "./components/FindingTable"
import { DomainWatchFindingTable } from "./components/DomainWatchFindingTable"
import { FindingDetailPanel } from "./components/FindingDetailPanel"
import { FindingFormDialog } from "./components/FindingFormDialog"
import { createFinding, updateFinding, deleteFinding, updateFindingStatus } from "./services/finding-service"
import { extractFindingId, extractOrgIdFromFinding, extractDomainFromUrl, normalizeUrl, resolveDomainWatchUpdateValue } from "./utils/finding-transformers"
import { getFindingConfig } from "./config/finding-config"
import { apiToStatusMap, statusOptions } from "./utils/finding-helpers"
import { mockFindings } from "./data/mock-findings"
import { DEFAULT_REPORTED_BY, normalizeReportedBy } from "./utils/reported-by"

const workspaceSections: WorkspaceSection[] = [
  {
    label: "Domain Watch",
    icon: Globe,
    description: "Monitor suspicious domains that imitate brand infrastructure.",
    subsections: ["Impersonated Domain"],
  },
  {
    label: "Social Media",
    icon: Users,
    description: "Track social impersonation and reputation drift across platforms.",
    subsections: ["Brand Impersonation", "VVIP Impersonation"],
  },
  {
    label: "Data Exposure",
    icon: Network,
    description: "Investigate leaked or exposed data across the open web and dark web.",
    subsections: [
      "Exposed Docs",
      "Exposed Emails",
      "Exposed Tokens",
      "Exposed Repositories",
      "Exposed Buckets",
      "Exposed Pastes",
    ],
  },
  {
    label: "Malicious Sites",
    icon: ShieldAlert,
    description: "Review phishing, clones, and malicious redirect infrastructure.",
    subsections: ["Phishing", "Bogus Site", "Clone Site", "Fake Survey", "Malicious Redirect"],
  },
  {
    label: "Fake Ads",
    icon: Megaphone,
    description: "Monitor paid placements abusing brand keywords.",
    subsections: ["Social Media Ads", "Google Ads"],
  },
  {
    label: "Fake Hiring",
    icon: MailWarning,
    description: "Identify fraudulent recruitment and HR outreach.",
    subsections: [],
  },
  {
    label: "Rogue Apps",
    icon: Smartphone,
    description: "Surface mobile apps mimicking official properties.",
    subsections: [],
  },
  {
    label: "Lead Generation",
    icon: BadgeCheck,
    description: "Assess suspicious lead capture flows and forms.",
    subsections: [],
  },
  {
    label: "Email Fraud",
    icon: MailWarning,
    description: "Review spoofed emails and phishing campaigns.",
    subsections: [],
  },
  {
    label: "Fake Location",
    icon: MapPin,
    description: "Monitor fake listings and location spoofing.",
    subsections: [],
  },
  {
    label: "Malware",
    icon: Bug,
    description: "Track malicious payloads tied to brand abuse.",
    subsections: [],
  },
]

function normalizeThreatHubDetectionSource(value?: string | null): "CyberCube" | "Member Submitted" {
  return value === "Member" || value === "Member submitted" || value === "Member Submitted"
    ? "Member Submitted"
    : "CyberCube"
}

type TagInventoryItem = {
  id: string | number
  name: string
  platform?: string
  status?: string
  color?: string | null
}

const FALLBACK_TAG_COLORS = [
  "#f43f5e",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#06b6d4",
  "#22c55e",
]

export default function WorkspacePage() {
  return (
    <WorkspaceApiOptionsProvider useNumericOrgIdInGet>
      <WorkspacePageContent />
    </WorkspaceApiOptionsProvider>
  )
}

function WorkspacePageContent() {
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [activeSection, setActiveSection] = useState(workspaceSections[0].label)
  const [activeSubsection, setActiveSubsection] = useState("")
  const [serverCurrentPage, setServerCurrentPage] = useState(1)
  const [serverItemsPerPage, setServerItemsPerPage] = useState(10)
  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      setProfileUserType((res.data as { userType?: string })?.userType ?? null)
    })
    return () => { cancelled = true }
  }, [])
  const isClientUser = profileUserType != null && String(profileUserType).toLowerCase() === "client"
  const { canEditFinding, canAddFinding, canApproveRejectWorkspaceFindings } = useCubeXRbac()
  const isAllOrganizationsMode = selectedOrganizations.length === 0

  const currentSection = useMemo(
    () => workspaceSections.find((section) => section.label === activeSection) ?? workspaceSections[0],
    [activeSection],
  )

  const availableSubsections = currentSection.subsections.length
    ? currentSection.subsections
    : [currentSection.label]

  const resolvedActiveSubsection = activeSubsection || availableSubsections[0]
  const domainWatchOptions = useMemo(
    () =>
      isAllOrganizationsMode
        ? {
            enabled: activeSection === "Domain Watch",
            currentPage: serverCurrentPage,
            itemsPerPage: serverItemsPerPage,
          }
        : undefined,
    [activeSection, isAllOrganizationsMode, serverCurrentPage, serverItemsPerPage],
  )
  const subsectionScopedOptions = useMemo(
    () =>
      isAllOrganizationsMode
        ? {
            currentPage: serverCurrentPage,
            itemsPerPage: serverItemsPerPage,
            activeSubsection: resolvedActiveSubsection,
          }
        : undefined,
    [isAllOrganizationsMode, resolvedActiveSubsection, serverCurrentPage, serverItemsPerPage],
  )
  const singleSectionOptions = useMemo(
    () =>
      isAllOrganizationsMode
        ? {
            currentPage: serverCurrentPage,
            itemsPerPage: serverItemsPerPage,
          }
        : undefined,
    [isAllOrganizationsMode, serverCurrentPage, serverItemsPerPage],
  )
  const socialMediaOptions = useMemo(
    () =>
      subsectionScopedOptions
        ? { ...subsectionScopedOptions, enabled: activeSection === "Social Media" }
        : undefined,
    [activeSection, subsectionScopedOptions],
  )
  const dataExposureOptions = useMemo(
    () =>
      subsectionScopedOptions
        ? { ...subsectionScopedOptions, enabled: activeSection === "Data Exposure" }
        : undefined,
    [activeSection, subsectionScopedOptions],
  )
  const maliciousSitesOptions = useMemo(
    () =>
      subsectionScopedOptions
        ? { ...subsectionScopedOptions, enabled: activeSection === "Malicious Sites" }
        : undefined,
    [activeSection, subsectionScopedOptions],
  )
  const fakeAdsOptions = useMemo(
    () =>
      subsectionScopedOptions
        ? { ...subsectionScopedOptions, enabled: activeSection === "Fake Ads" }
        : undefined,
    [activeSection, subsectionScopedOptions],
  )
  const fakeHiringOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Fake Hiring" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  const rogueAppsOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Rogue Apps" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  const leadGenerationOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Lead Generation" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  const emailFraudOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Email Fraud" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  const fakeLocationOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Fake Location" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  const malwareOptions = useMemo(
    () =>
      singleSectionOptions
        ? { ...singleSectionOptions, enabled: activeSection === "Malware" }
        : undefined,
    [activeSection, singleSectionOptions],
  )
  
  // API hooks
  const { findings: domainWatchFindings, isLoading: isLoadingDomainWatch, refetch: refetchDomainWatch, totalItems: domainWatchTotalItems } = useDomainWatch(domainWatchOptions)
  const { findings: socialMediaFindings, isLoading: isLoadingSocialMedia, refetch: refetchSocialMedia, totalItems: socialMediaTotalItems } = useSocialMedia(socialMediaOptions)
  const { findings: dataExposureFindings, isLoading: isLoadingDataExposure, refetch: refetchDataExposure, totalItems: dataExposureTotalItems } = useDataExposure(dataExposureOptions)
  const { findings: maliciousSitesFindings, isLoading: isLoadingMaliciousSites, refetch: refetchMaliciousSites, totalItems: maliciousSitesTotalItems } = useMaliciousSites(maliciousSitesOptions)
  const { findings: fakeAdsFindings, isLoading: isLoadingFakeAds, refetch: refetchFakeAds, totalItems: fakeAdsTotalItems } = useFakeAds(fakeAdsOptions)
  const { findings: fakeHiringFindings, isLoading: isLoadingFakeHiring, refetch: refetchFakeHiring, totalItems: fakeHiringTotalItems } = useFakeHiring(fakeHiringOptions)
  const { findings: rogueAppsFindings, isLoading: isLoadingRogueApps, refetch: refetchRogueApps, totalItems: rogueAppsTotalItems } = useRogueApps(rogueAppsOptions)
  const { findings: leadGenerationFindings, isLoading: isLoadingLeadGeneration, refetch: refetchLeadGeneration, totalItems: leadGenerationTotalItems } = useLeadGeneration(leadGenerationOptions)
  const { findings: emailFraudFindings, isLoading: isLoadingEmailFraud, refetch: refetchEmailFraud, totalItems: emailFraudTotalItems } = useEmailFraud(emailFraudOptions)
  const { findings: fakeLocationFindings, isLoading: isLoadingFakeLocation, refetch: refetchFakeLocation, totalItems: fakeLocationTotalItems } = useFakeLocation(fakeLocationOptions)
  const { findings: malwareFindings, isLoading: isLoadingMalware, refetch: refetchMalware, totalItems: malwareTotalItems } = useMalware(malwareOptions)

  // State
  const [selectedFindingId, setSelectedFindingId] = useState("")
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [formSection, setFormSection] = useState(workspaceSections[0].label)
  const [formSubsection, setFormSubsection] = useState("Impersonated Domain")
  const [formSeverity, setFormSeverity] = useState("Medium")
  const [formStatus, setFormStatus] = useState("Monitoring")
  const [formUrl, setFormUrl] = useState("")
  const [formEmail, setFormEmail] = useState<string | null>(null)
  const [formReportedBy, setFormReportedBy] = useState(DEFAULT_REPORTED_BY)
  const [formTags, setFormTags] = useState("")
  const [formOrganizationId, setFormOrganizationId] = useState<string | null>(null)
  const [isCreatingFinding, setIsCreatingFinding] = useState(false)
  const [isLoadingDomainDetails, setIsLoadingDomainDetails] = useState(false)
  const [domainDetails, setDomainDetails] = useState<any>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null)
  const [isDeletingFinding, setIsDeletingFinding] = useState<string | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [findingToDelete, setFindingToDelete] = useState<any>(null)
  const [isEditingFinding, setIsEditingFinding] = useState(false)
  const [editingFinding, setEditingFinding] = useState<any>(null)
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({})
  const [statusFilter, setStatusFilter] = useState("All")
  const [tagFilter, setTagFilter] = useState("all")
  const [dateRangePreset, setDateRangePreset] = useState("Last year")
  const [customDateRange, setCustomDateRange] = useState({ from: "", to: "" })
  const [searchQuery, setSearchQuery] = useState("")
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)
  const [isBulkUpdating, setIsBulkUpdating] = useState(false)
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false)
  const [findingIdsToDelete, setFindingIdsToDelete] = useState<string[]>([])
  const [sortColumn, setSortColumn] = useState<"Finding" | "Severity" | "Status" | "Created" | "Last Modified">("Created")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  const [appliedOrgIds, setAppliedOrgIds] = useState<string[]>([])
  const [appliedDateRange, setAppliedDateRange] = useState<{ from?: string; to?: string }>({})
  const [appliedCategory, setAppliedCategory] = useState<string>("")
  const [tagInventory, setTagInventory] = useState<TagInventoryItem[]>([])
  const [isLoadingTagInventory, setIsLoadingTagInventory] = useState(false)

  // When none selected (header "All organizations"): show no orgs in dropdown. Otherwise filter to selected.
  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
    }
    return []
  }, [organizations, selectedOrganizations])

  const fetchCubexTagInventory = useCallback(async () => {
    setIsLoadingTagInventory(true)
    try {
      const response = await apiClient.get<TagInventoryItem[]>("/tag-inventory/platform/CUBEX", undefined, true)
      if (response.error) {
        setTagInventory([])
        return
      }
      setTagInventory(extractArrayData(response))
    } catch {
      setTagInventory([])
    } finally {
      setIsLoadingTagInventory(false)
    }
  }, [])

  useEffect(() => {
    void fetchCubexTagInventory()
  }, [fetchCubexTagInventory])

  const tagColorByName = useMemo(() => {
    const map = new Map<string, string>()
    tagInventory.forEach((tag, index) => {
      const normalizedName = (tag.name || "").trim()
      if (!normalizedName) return
      map.set(normalizedName, tag.color || FALLBACK_TAG_COLORS[index % FALLBACK_TAG_COLORS.length])
    })
    return map
  }, [tagInventory])

  const inventoryTagOptions = useMemo(
    () =>
      Array.from(
        new Set(
          tagInventory
            .map((tag) => (tag.name || "").trim())
            .filter((name) => name.length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [tagInventory],
  )

  const getFindingTags = useCallback((finding: any): string[] => {
    const rawTags = finding?.metadata?.tags ?? finding?.tags
    if (Array.isArray(rawTags)) {
      return rawTags
        .map((tag: unknown) => String(tag || "").trim())
        .filter((tag: string) => tag.length > 0)
    }
    if (typeof rawTags === "string") {
      return rawTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0)
    }
    return []
  }, [])

  const getTagColor = useCallback(
    (tagName: string) => tagColorByName.get(tagName) || FALLBACK_TAG_COLORS[0],
    [tagColorByName],
  )

  // Set default organization when available organizations change
  useEffect(() => {
    if (availableOrganizations.length > 0 && !formOrganizationId) {
      setFormOrganizationId(availableOrganizations[0].id)
    }
  }, [availableOrganizations, formOrganizationId])

  // Set default status when section/subsection changes (for initial load)
  useEffect(() => {
    if (!isEditingFinding) {
      const config = getFindingConfig(formSection, formSubsection)
      const apiStatus = config?.defaultValues?.status || "MONITOR"
      const uiStatus = apiToStatusMap[apiStatus] || "Monitoring"
      setFormStatus(uiStatus)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formSection, formSubsection, isEditingFinding])

  // Refetch functions map for service
  const refetchFunctions = useMemo(() => ({
    "Domain Watch": refetchDomainWatch,
    "Social Media": refetchSocialMedia,
    "Data Exposure": refetchDataExposure,
    "Malicious Sites": refetchMaliciousSites,
    "Fake Ads": refetchFakeAds,
    "Fake Hiring": refetchFakeHiring,
    "Rogue Apps": refetchRogueApps,
    "Lead Generation": refetchLeadGeneration,
    "Email Fraud": refetchEmailFraud,
    "Fake Location": refetchFakeLocation,
    "Malware": refetchMalware,
  }), [
    refetchDomainWatch,
    refetchSocialMedia,
    refetchDataExposure,
    refetchMaliciousSites,
    refetchFakeAds,
    refetchFakeHiring,
    refetchRogueApps,
    refetchLeadGeneration,
    refetchEmailFraud,
    refetchFakeLocation,
    refetchMalware,
  ])

  // Helper function for type-safe refetch access
  const getRefetchFunction = useCallback((section: string | undefined): (() => Promise<void>) | null => {
    if (!section || !(section in refetchFunctions)) {
      return null
    }
    return refetchFunctions[section as keyof typeof refetchFunctions]
  }, [refetchFunctions])

  // Merge API data with mock data
  const allFindings = useMemo(() => {
    const sectionFindingsMap: Record<string, any[]> = {
      "Domain Watch": domainWatchFindings,
      "Social Media": socialMediaFindings,
      "Data Exposure": dataExposureFindings,
      "Malicious Sites": maliciousSitesFindings,
      "Fake Ads": fakeAdsFindings,
      "Fake Hiring": fakeHiringFindings,
      "Rogue Apps": rogueAppsFindings,
      "Lead Generation": leadGenerationFindings,
      "Email Fraud": emailFraudFindings,
      "Fake Location": fakeLocationFindings,
      "Malware": malwareFindings,
    }

    if (sectionFindingsMap[currentSection.label]) {
      return sectionFindingsMap[currentSection.label]
    }

    // Filter mock findings for other sections
    const apiSections = Object.keys(sectionFindingsMap)
    return mockFindings.filter((finding) => !apiSections.includes(finding.section))
  }, [
    currentSection.label,
    domainWatchFindings,
    socialMediaFindings,
    dataExposureFindings,
    maliciousSitesFindings,
    fakeAdsFindings,
    fakeHiringFindings,
    rogueAppsFindings,
    leadGenerationFindings,
    emailFraudFindings,
    fakeLocationFindings,
    malwareFindings,
  ])

  const activeFindings = useMemo(() => {
    return allFindings.filter((finding) => {
      if (finding.section !== currentSection.label) return false
      const key = finding.subsection || currentSection.label
      return key === resolvedActiveSubsection
    })
  }, [allFindings, currentSection.label, resolvedActiveSubsection])

  // Get findings for the current form section (for duplicate checking in dialog)
  const formFindings = useMemo(() => {
    switch (formSection) {
      case "Domain Watch":
        return domainWatchFindings
      case "Social Media":
        return socialMediaFindings
      case "Data Exposure":
      return dataExposureFindings
      case "Malicious Sites":
      return maliciousSitesFindings
      case "Fake Ads":
      return fakeAdsFindings
      case "Fake Hiring":
      return fakeHiringFindings
      case "Rogue Apps":
      return rogueAppsFindings
      case "Lead Generation":
      return leadGenerationFindings
      case "Email Fraud":
      return emailFraudFindings
      case "Fake Location":
      return fakeLocationFindings
      case "Malware":
      return malwareFindings
      default:
        return []
    }
  }, [
    formSection,
    domainWatchFindings,
    socialMediaFindings,
    dataExposureFindings,
    maliciousSitesFindings,
    fakeAdsFindings,
    fakeHiringFindings,
    rogueAppsFindings,
    leadGenerationFindings,
    emailFraudFindings,
    fakeLocationFindings,
    malwareFindings,
  ])

  const dateRange = useMemo(() => {
    // When coming from dashboard (or other link) with from/to in URL, use applied date range
    if (appliedDateRange.from || appliedDateRange.to) {
      const today = new Date().toISOString().slice(0, 10)
      return {
        from: appliedDateRange.from || "1970-01-01",
        to: appliedDateRange.to || today,
      }
    }
    if (dateRangePreset === "Custom") {
      return {
        from: customDateRange.from || "1970-01-01",
        to: customDateRange.to || new Date().toISOString().slice(0, 10),
      }
    }
    const today = new Date()
    const format = (date: Date) => date.toISOString().slice(0, 10)
    if (dateRangePreset === "Last 24 hours") {
      const from = new Date(today)
      from.setHours(today.getHours() - 24)
      return { from: format(from), to: format(today) }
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
    const start = new Date(today)
    start.setDate(today.getDate() - days)
    return { from: format(start), to: format(today) }
  }, [appliedDateRange.from, appliedDateRange.to, customDateRange.from, customDateRange.to, dateRangePreset])

  const baseFilteredFindings = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return activeFindings.filter((finding) => {
      const findingTags = getFindingTags(finding)
      const matchesSearch =
        !normalized ||
        finding.id?.toLowerCase().includes(normalized) ||
        finding.title?.toLowerCase().includes(normalized) ||
        (finding.url && finding.url.toLowerCase().includes(normalized)) ||
        finding.metadata?.type?.toLowerCase().includes(normalized) ||
        findingTags.some((tag: string) => tag.toLowerCase().includes(normalized)) ||
        finding.evidence?.text?.toLowerCase().includes(normalized)
      
      // Parse date
      let createdDate: Date
      try {
        if (!finding.created || typeof finding.created !== 'string') {
          createdDate = new Date()
        } else if (finding.created.includes(' ')) {
          const [datePart, timePart] = finding.created.split(' ')
          const [year, month, day] = datePart.split('-').map(Number)
          const [hours, minutes, seconds] = timePart.split(':').map(Number)
          createdDate = new Date(year, month - 1, day, hours, minutes, seconds)
        } else {
          createdDate = new Date(finding.created)
        }
      } catch {
        createdDate = new Date()
      }
      
      const createdDateOnly = createdDate.toISOString().slice(0, 10)
      const matchesDate = createdDateOnly >= dateRange.from && createdDateOnly <= dateRange.to

      const matchesTag = tagFilter === "all" || findingTags.includes(tagFilter)

      return matchesSearch && matchesDate && matchesTag
    })
  }, [activeFindings, dateRange.from, dateRange.to, getFindingTags, searchQuery, tagFilter])

  const filteredActiveFindings = useMemo(() => {
    return baseFilteredFindings.filter((finding) => {
      const statusValue = statusOverrides[finding.id] ?? finding.status
      return statusFilter === "All" || statusValue === statusFilter
    })
  }, [baseFilteredFindings, statusFilter, statusOverrides])

  const totalItemsBySection: Record<string, number> = {
    "Domain Watch": domainWatchTotalItems,
    "Social Media": socialMediaTotalItems,
    "Data Exposure": dataExposureTotalItems,
    "Malicious Sites": maliciousSitesTotalItems,
    "Fake Ads": fakeAdsTotalItems,
    "Fake Hiring": fakeHiringTotalItems,
    "Rogue Apps": rogueAppsTotalItems,
    "Lead Generation": leadGenerationTotalItems,
    "Email Fraud": emailFraudTotalItems,
    "Fake Location": fakeLocationTotalItems,
    "Malware": malwareTotalItems,
  }
  const currentSectionTotalItems = isAllOrganizationsMode
    ? totalItemsBySection[currentSection.label] ?? filteredActiveFindings.length
    : filteredActiveFindings.length

  // Sort findings based on selected column and direction
  const sortedFindings = useMemo(() => {
    const sorted = [...filteredActiveFindings]
    
    sorted.sort((a, b) => {
      let comparison = 0
      
      switch (sortColumn) {
        case "Finding": {
          // Sort by Finding ID (alphabetical)
          const idA = (a.public_id || a.findingId || a.id || "").toLowerCase()
          const idB = (b.public_id || b.findingId || b.id || "").toLowerCase()
          comparison = idA.localeCompare(idB)
          break
        }
        case "Severity": {
          // Sort by severity priority: Critical > High > Medium > Low
          const severityOrder: Record<string, number> = {
            "Critical": 4,
            "High": 3,
            "Medium": 2,
            "Low": 1,
          }
          const severityA = severityOrder[a.severity] || 0
          const severityB = severityOrder[b.severity] || 0
          comparison = severityA - severityB
          break
        }
        case "Status": {
          // Sort by status (alphabetical)
          const statusA = (statusOverrides[a.id] ?? a.status ?? "").toLowerCase()
          const statusB = (statusOverrides[b.id] ?? b.status ?? "").toLowerCase()
          comparison = statusA.localeCompare(statusB)
          break
        }
        case "Created": {
          // Sort by created date
          let dateA: Date
          let dateB: Date
          
          try {
            if (!a.created || typeof a.created !== 'string') {
              dateA = new Date(0)
            } else if (a.created.includes(' ')) {
              const [datePart, timePart] = a.created.split(' ')
              const [year, month, day] = datePart.split('-').map(Number)
              const [hours, minutes, seconds] = timePart.split(':').map(Number)
              dateA = new Date(year, month - 1, day, hours, minutes, seconds)
            } else {
              dateA = new Date(a.created)
            }
          } catch {
            dateA = new Date(0)
          }
          
          try {
            if (!b.created || typeof b.created !== 'string') {
              dateB = new Date(0)
            } else if (b.created.includes(' ')) {
              const [datePart, timePart] = b.created.split(' ')
              const [year, month, day] = datePart.split('-').map(Number)
              const [hours, minutes, seconds] = timePart.split(':').map(Number)
              dateB = new Date(year, month - 1, day, hours, minutes, seconds)
            } else {
              dateB = new Date(b.created)
            }
          } catch {
            dateB = new Date(0)
          }
          
          comparison = dateA.getTime() - dateB.getTime()
          break
        }
        case "Last Modified": {
          // Sort by last modified date
          let dateA: Date
          let dateB: Date
          
          try {
            if (!a.modified || typeof a.modified !== 'string') {
              dateA = new Date(0)
            } else if (a.modified.includes(' ')) {
              const [datePart, timePart] = a.modified.split(' ')
              const [year, month, day] = datePart.split('-').map(Number)
              const [hours, minutes, seconds] = timePart.split(':').map(Number)
              dateA = new Date(year, month - 1, day, hours, minutes, seconds)
            } else {
              dateA = new Date(a.modified)
            }
          } catch {
            dateA = new Date(0)
          }
          
          try {
            if (!b.modified || typeof b.modified !== 'string') {
              dateB = new Date(0)
            } else if (b.modified.includes(' ')) {
              const [datePart, timePart] = b.modified.split(' ')
              const [year, month, day] = datePart.split('-').map(Number)
              const [hours, minutes, seconds] = timePart.split(':').map(Number)
              dateB = new Date(year, month - 1, day, hours, minutes, seconds)
            } else {
              dateB = new Date(b.modified)
            }
          } catch {
            dateB = new Date(0)
          }
          
          comparison = dateA.getTime() - dateB.getTime()
          break
        }
      }
      
      // Apply sort direction
      return sortDirection === "asc" ? comparison : -comparison
    })
    
    return sorted
  }, [filteredActiveFindings, sortColumn, sortDirection, statusOverrides])

  const statusCounts = useMemo(() => {
    const base = ["Monitoring", "Approved", "Disregarded", "Pending"].reduce<Record<string, number>>(
      (acc, status) => {
      acc[status] = 0
      return acc
      },
      {},
    )
    baseFilteredFindings.forEach((finding) => {
      const statusValue = statusOverrides[finding.id] ?? finding.status
      base[statusValue] = (base[statusValue] ?? 0) + 1
    })
    return base
  }, [baseFilteredFindings, statusOverrides])

  const selectedFinding =
    sortedFindings.find((finding) => finding.id === selectedFindingId) ??
    (sortedFindings.length > 0 ? sortedFindings[0] : null)

  const activeOrgId = appliedOrgIds[0] ?? organizations[0]?.id ?? "org-cybercube"
  const activeOrgName =
    organizations.find((org) => org.id === activeOrgId)?.name ?? "CyberCube"

  // Handle URL params
  useEffect(() => {
    if (!searchParams) return
    const orgIdsParam = searchParams.get("orgIds")
    const fromParam = searchParams.get("from")
    const toParam = searchParams.get("to")
    const categoryParam = searchParams.get("category")
    const findingIdParam = searchParams.get("findingId")

    if (orgIdsParam) {
      const parsed = orgIdsParam.split(",").map((id) => id.trim()).filter(Boolean)
      setAppliedOrgIds(parsed)
    }
    if (fromParam || toParam) {
      setAppliedDateRange({ from: fromParam ?? undefined, to: toParam ?? undefined })
    }
    if (categoryParam) {
      setAppliedCategory(categoryParam)
      const categoryMap: Record<string, { section: string; subsection: string }> = {
        Phishing: { section: "Malicious Sites", subsection: "Phishing" },
        Impersonation: { section: "Social Media", subsection: "Brand Impersonation" },
        "Fake Apps": { section: "Rogue Apps", subsection: "Rogue Apps" },
        "Rogue Ads": { section: "Fake Ads", subsection: "Social Media Ads" },
        "Fraud Pages": { section: "Malicious Sites", subsection: "Bogus Site" },
        "Leaked Docs": { section: "Data Exposure", subsection: "Exposed Docs" },
      }
      const mapped = categoryMap[categoryParam]
      if (mapped) {
        setActiveSection(mapped.section)
        setActiveSubsection(mapped.subsection)
      }
    }
    if (findingIdParam) {
      setSelectedFindingId(findingIdParam)
      setIsDetailsOpen(true)
    }
    const statusParam = searchParams.get("status")
    if (statusParam && statusOptions.includes(statusParam)) {
      setStatusFilter(statusParam)
    }
  }, [searchParams])

  // Auto-select first finding
  useEffect(() => {
    if (!sortedFindings.length) {
      setSelectedFindingId("")
      setIsDetailsOpen(false)
      return
    }
    if (!selectedFindingId || !sortedFindings.find((finding) => finding.id === selectedFindingId)) {
      setSelectedFindingId(sortedFindings[0].id)
    }
  }, [sortedFindings, selectedFindingId])

  useEffect(() => {
    if (isAllOrganizationsMode) {
      setServerCurrentPage(1)
    }
  }, [activeSection, resolvedActiveSubsection, isAllOrganizationsMode])

  useEffect(() => {
    if (!isAllOrganizationsMode) return
    const totalPages = Math.max(1, Math.ceil(currentSectionTotalItems / serverItemsPerPage))
    if (serverCurrentPage > totalPages) {
      setServerCurrentPage(totalPages)
    }
  }, [currentSectionTotalItems, isAllOrganizationsMode, serverCurrentPage, serverItemsPerPage])
  
  // Fetch domain details when Domain Watch finding is selected
  useEffect(() => {
    const fetchDomainDetails = async () => {
      if (!selectedFindingId || !isDetailsOpen) {
        setDomainDetails(null)
        return
      }
      
      const finding = sortedFindings.find((f) => f.id === selectedFindingId)
      
      if (finding?.section !== "Domain Watch") {
        setDomainDetails(null)
        return
      }
      
      setIsLoadingDomainDetails(true)
      
      try {
        const domainId = extractFindingId(finding) || selectedFindingId
        
        if (!domainId) {
          toast({
            title: "Error",
            description: "Invalid domain ID",
            variant: "destructive",
          })
          setDomainDetails(null)
          return
        }
        
        const response = await apiClient.get(`/domain-watch/impersonated-domains/${domainId}`)
        
        if (response.error) {
          toast({
            title: "Error",
            description: response.error || response.message || "Failed to fetch domain details",
            variant: "destructive",
          })
          setDomainDetails(null)
          return
        }
        
        if (response.data) {
          setDomainDetails(response.data)
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to fetch domain details",
          variant: "destructive",
        })
        setDomainDetails(null)
      } finally {
        setIsLoadingDomainDetails(false)
      }
    }
    
    fetchDomainDetails()
  }, [selectedFindingId, isDetailsOpen, sortedFindings, toast])

  // Handle creating a new finding
  const handleCreateFinding = useCallback(async (exposedEmailRows?: Array<{ url: string; email: string }>) => {
    if (!formOrganizationId) {
      toast({
        title: "Validation Error",
        description: "Please select an organization",
        variant: "destructive",
      })
      return
    }
    
    setIsCreatingFinding(true)
    
    try {
      // Special handling for Exposed Emails with two-field approach
      if (formSubsection === "Exposed Emails" && exposedEmailRows) {
        // Deduplicate rows (URL + email combination)
        const seen = new Set<string>()
        const uniqueRows = exposedEmailRows.filter((row) => {
          if (!row.url.trim() || !row.email.trim()) return false
          const normalizedUrl = normalizeUrl(row.url)
          const key = `${normalizedUrl.toLowerCase()}|${row.email.toLowerCase()}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
        
        let successCount = 0
        let errorCount = 0
        const errors: string[] = []
        
        // Create finding for each unique row
        for (const row of uniqueRows) {
          const result = await createFinding(
            formSection,
            formSubsection,
            {
              url: row.url,
              tags: formTags,
              severity: formSeverity,
              status: formStatus,
              organizationId: formOrganizationId,
              email: row.email,
              similarityPercent: null,
              reportedBy: formReportedBy,
            },
            refetchFunctions,
            true, // skipRefetch = true for bulk operations
          )
          
          if (result.success) {
            successCount++
          } else {
            errorCount++
            errors.push(`${row.url}, ${row.email}: ${result.error || "Failed"}`)
          }
        }
        
        // Refetch once after all creations are complete
        if (successCount > 0) {
          const refetchFn = getRefetchFunction(formSection)
          if (refetchFn) {
            try {
              store.dispatch(clearCache())
              await new Promise(resolve => setTimeout(resolve, 1000))
              await refetchFn()
            } catch (error) {
              // Still show success toast even if refetch fails
            }
          }
        }
        
        // Show summary
        if (errorCount === 0) {
          toast({
            title: "Success",
            description: `${successCount} finding${successCount > 1 ? "s" : ""} added successfully`,
          })
        } else {
          toast({
            title: "Partial Success",
            description: `${successCount} added, ${errorCount} failed. ${errors.join(". ")}`,
            variant: "destructive",
          })
        }
        
        setIsCreatingFinding(false)
        setShowDialog(false)
        setFormUrl("")
        setFormEmail(null)
        setFormTags("")
        return
      }
      
      // Check if bulk add (newline-separated) - based on config
      const config = getFindingConfig(formSection, formSubsection)
      const isBulkAdd = config?.supportsBulkAdd && formUrl.includes("\n")
      
      if (isBulkAdd) {
        // Parse lines and extract URL + email (required for Exposed Emails) or similarity (optional for Clone Site)
        const lines = formUrl
          .split("\n")
          .map((d) => d.trim())
          .filter((d) => d.length > 0)
        
        // Parse each line for Exposed Emails or Clone Site
        const parsedItems: Array<{ url: string; email?: string | null; similarityPercent?: number | null }> = []
        
        if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
          // Parse comma-separated format
          for (const line of lines) {
            const parts = line.split(",").map(p => p.trim()).filter(p => p.length > 0)
            if (parts.length === 0) continue
            
            const url = parts[0]
            const optionalValue = parts.length > 1 ? parts[1] : null
            
            if (formSubsection === "Exposed Emails") {
              parsedItems.push({ url, email: optionalValue || null })
            } else if (formSubsection === "Clone Site") {
              const similarity = optionalValue ? parseFloat(optionalValue) : null
              parsedItems.push({ 
                url, 
                similarityPercent: (similarity !== null && !isNaN(similarity)) ? similarity : null 
              })
            }
          }
        } else {
          // Regular parsing for other sections
          for (const line of lines) {
            parsedItems.push({ url: line })
          }
        }
        
        // Deduplicate domains/URLs (case-insensitive) to avoid unnecessary API calls
        // Keep first occurrence of each unique domain/URL
        const seenDomains = new Set<string>()
        const uniqueItems = parsedItems.filter((item) => {
          // Normalize domain/URL for deduplication
          const normalized = normalizeUrl(item.url)
          
          let key: string
          if (formSection === "Domain Watch") {
            // Domain Watch: extract domain only (ignore path)
            const extracted = extractDomainFromUrl(normalized)
            key = extracted?.toLowerCase() || item.url.toLowerCase()
          } else if (formSubsection === "Exposed Emails") {
            // Exposed Emails: URL + email combination for uniqueness
            const emailPart = item.email ? `|${item.email.toLowerCase()}` : ""
            key = normalized.toLowerCase() + emailPart
          } else {
            // Other sections: use full normalized URL (include path)
            key = normalized.toLowerCase()
          }
          
          if (seenDomains.has(key)) {
            return false // Skip duplicate
          }
          seenDomains.add(key)
          return true // Keep first occurrence
        })
        
        let successCount = 0
        let errorCount = 0
        const errors: string[] = []
        
        // Create finding for each unique item (skip refetch during loop)
        for (const item of uniqueItems) {
          const result = await createFinding(
            formSection,
            formSubsection,
            {
              url: item.url,
              tags: formTags,
              severity: formSeverity,
              status: formStatus,
              organizationId: formOrganizationId,
              email: item.email || null,
              similarityPercent: item.similarityPercent !== undefined ? item.similarityPercent : null,
              reportedBy: formReportedBy,
            },
            refetchFunctions,
            true, // skipRefetch = true for bulk operations
          )
          
          if (result.success) {
            successCount++
          } else {
            errorCount++
            const itemLabel = item.email ? `${item.url}, ${item.email}` : 
                            (item.similarityPercent !== null && item.similarityPercent !== undefined) ? `${item.url}, ${item.similarityPercent}` :
                            item.url
            errors.push(`${itemLabel}: ${result.error || "Failed"}`)
          }
        }
        
        // Refetch once after all bulk creations are complete (with delay to ensure backend processing)
        if (successCount > 0) {
          const refetchFn = getRefetchFunction(formSection)
          if (refetchFn) {
            try {
              // Clear cache to ensure fresh data
              store.dispatch(clearCache())
              await new Promise(resolve => setTimeout(resolve, 1000)) // 1000ms delay to ensure backend processing
              await refetchFn()
            } catch (error) {
              // Still show success toast even if refetch fails
            }
          }
        }
        
        // Show summary
        if (errorCount === 0) {
          const itemLabel = formSubsection === "Exposed Emails" ? "finding" : 
                          formSubsection === "Clone Site" ? "finding" :
                          "domain"
          toast({
            title: "Success",
            description: `${successCount} ${itemLabel}${successCount > 1 ? "s" : ""} added successfully`,
          })
        } else {
          toast({
            title: "Partial Success",
            description: `${successCount} added, ${errorCount} failed. ${errors.join(". ")}`,
            variant: "destructive",
          })
        }
      } else {
        // Single record creation - parse comma-separated format for Clone Site only (Exposed Emails handled above)
        let url = formUrl
        let email: string | null = null
        let similarityPercent: number | null = null
        
        if (formSubsection === "Clone Site") {
          const parts = formUrl.split(",").map(p => p.trim()).filter(p => p.length > 0)
          if (parts.length > 0) {
            url = parts[0]
            if (parts.length > 1) {
              const similarity = parseFloat(parts[1])
              similarityPercent = (!isNaN(similarity)) ? similarity : null
            }
          }
        }
        
        const result = await createFinding(
          formSection,
          formSubsection,
          {
            url: url,
            tags: formTags,
            severity: formSeverity,
            status: formStatus,
            organizationId: formOrganizationId,
            email: email,
            similarityPercent: similarityPercent,
            reportedBy: formReportedBy,
          },
          refetchFunctions,
          false, // skipRefetch = false, will refetch with delay
        )

        if (!result.success) {
          toast({
            title: "Error",
            description: result.error || "Failed to create finding",
            variant: "destructive",
          })
          return
        }
        
        toast({
          title: "Success",
          description: "Finding created successfully",
        })
      }
        
        // Reset form
        setFormUrl("")
        setFormEmail(null)
        setFormReportedBy(DEFAULT_REPORTED_BY)
        setFormTags("")
      const resetConfig = getFindingConfig(formSection, formSubsection)
      setFormSeverity(resetConfig?.defaultSeverity || "Medium")
      const apiStatus = resetConfig?.defaultValues?.status || "MONITOR"
      setFormStatus(apiToStatusMap[apiStatus] || "Monitoring")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
        setShowDialog(false)
      } catch (error: any) {
        toast({
          title: "Error",
        description: error?.message || "Failed to create finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
  }, [
    formSection,
    formSubsection,
    formUrl,
    formTags,
    formSeverity,
    formOrganizationId,
    formReportedBy,
    refetchFunctions,
    availableOrganizations,
    toast,
  ])

  // Handle updating a finding
  const handleUpdateFinding = useCallback(async (exposedEmailRows?: Array<{ url: string; email: string }>) => {
    if (!editingFinding) return

      // For Exposed Emails, get URL and email from rows
      let urlToUpdate = formUrl
      let emailToUpdate: string | null = null
      
      if (formSubsection === "Exposed Emails" && exposedEmailRows && exposedEmailRows.length > 0) {
        const row = exposedEmailRows[0]
        urlToUpdate = row.url
        emailToUpdate = row.email || null
      }
      
      if (!urlToUpdate.trim()) {
        toast({
          title: "Validation Error",
          description: "URL/Asset is required",
          variant: "destructive",
        })
        return
      }
      
      setIsCreatingFinding(true)
      
      try {
      const result = await updateFinding(
        editingFinding,
        {
          url: urlToUpdate,
          tags: formTags,
          severity: formSeverity,
          status: formStatus,
          organizationId: formOrganizationId,
          email: emailToUpdate,
          reportedBy: formReportedBy,
        },
        refetchFunctions,
      )

      if (!result.success) {
          toast({
            title: "Error",
          description: result.error || "Failed to update finding",
            variant: "destructive",
          })
          return
        }
        
        toast({
          title: "Success",
        description: "Finding updated successfully",
        })
        
        // Reset form
        setFormUrl("")
        setFormEmail(null)
        setFormReportedBy(DEFAULT_REPORTED_BY)
        setFormTags("")
        const resetConfig = getFindingConfig(formSection, formSubsection)
        setFormSeverity(resetConfig?.defaultSeverity || "Medium")
        const apiStatus = resetConfig?.defaultValues?.status || "MONITOR"
        setFormStatus(apiToStatusMap[apiStatus] || "Monitoring")
      setIsEditingFinding(false)
      setEditingFinding(null)
        setShowDialog(false)
      } catch (error: any) {
        toast({
          title: "Error",
        description: error?.message || "Failed to update finding",
          variant: "destructive",
        })
      } finally {
        setIsCreatingFinding(false)
      }
  }, [editingFinding, formUrl, formTags, formSeverity, formSection, formSubsection, formOrganizationId, formReportedBy, refetchFunctions, toast])

  // Handle editing a finding
  const handleEditFinding = useCallback((finding: any) => {
    const findingOrgId = extractOrgIdFromFinding(finding, availableOrganizations[0]?.id || selectedOrganizationId)
    setFormOrganizationId(findingOrgId)
      setEditingFinding(finding)
    // For Domain Watch, use domain field (or extract from url if domain not available); for Email Fraud, use emailAddress; otherwise use url
    let urlValue = ""
    if (finding.section === "Domain Watch") {
      urlValue = resolveDomainWatchUpdateValue(finding)
      if (!urlValue && finding.url) {
        const extracted = extractDomainFromUrl(normalizeUrl(finding.url))
        urlValue = extracted || finding.url
      }
    } else if (finding.section === "Email Fraud") {
      urlValue = finding.emailAddress || ""
    } else {
      urlValue = finding.url || ""
    }
    setFormUrl(urlValue)
    // For Exposed Emails, set email field
    if (finding.subsection === "Exposed Emails") {
      setFormEmail(finding.email || null)
    } else {
      setFormEmail(null)
    }
      setFormReportedBy(normalizeReportedBy(finding.reportedBy))
      setFormTags(finding.metadata?.tags?.join(", ") || "")
      // Use finding's severity or config default
      const editConfig = getFindingConfig(finding.section || formSection, finding.subsection || formSubsection)
      setFormSeverity(finding.severity || editConfig?.defaultSeverity || "Medium")
      // Use finding's status or config default
      const currentStatus = statusOverrides[finding.id] ?? finding.status
      // If currentStatus is already a UI status, use it; otherwise map from API
      const uiStatus = statusOptions.includes(currentStatus) 
        ? currentStatus 
        : (apiToStatusMap[currentStatus] || "Monitoring")
      setFormStatus(uiStatus)
    setFormSection(finding.section || workspaceSections[0].label)
    setFormSubsection(finding.subsection || "")
      setIsEditingFinding(true)
      setShowDialog(true)
  }, [availableOrganizations, selectedOrganizationId])
  
  // Handle deleting a finding
  const handleDeleteFinding = useCallback((finding: any) => {
    const editableSections = [
      "Domain Watch",
      "Social Media",
      "Data Exposure",
      "Malicious Sites",
      "Fake Ads",
      "Fake Hiring",
      "Rogue Apps",
      "Lead Generation",
      "Email Fraud",
      "Fake Location",
      "Malware",
    ]

    if (editableSections.includes(finding.section)) {
      setFindingToDelete(finding)
      setDeleteModalOpen(true)
      return
    }
    
    toast({
      title: "Not implemented",
      description: "Deleting findings for this section is not yet implemented",
      variant: "destructive",
    })
  }, [toast])
  
  // Confirm delete
  const confirmDeleteFinding = useCallback(async () => {
    if (!findingToDelete) return
    
    setIsDeletingFinding(findingToDelete.id)
    
    try {
      const result = await deleteFinding(findingToDelete, refetchFunctions)
      
      if (!result.success) {
        toast({
          title: "Error",
          description: result.error || "Failed to delete finding",
          variant: "destructive",
        })
        return
      }
      
      toast({
        title: "Success",
        description: "Finding deleted successfully",
      })
      
      setDeleteModalOpen(false)
      setFindingToDelete(null)
      
      // Close details panel if deleted finding was selected
      if (selectedFindingId === findingToDelete.id) {
        setSelectedFindingId("")
        setIsDetailsOpen(false)
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to delete finding",
        variant: "destructive",
      })
    } finally {
      setIsDeletingFinding(null)
    }
  }, [findingToDelete, refetchFunctions, selectedFindingId, toast])

  // Handle bulk delete request (opens confirmation modal)
  const handleBulkDeleteRequest = useCallback((findingIds: string[]) => {
    if (findingIds.length === 0) return
    setFindingIdsToDelete(findingIds)
    setBulkDeleteModalOpen(true)
  }, [])

  // Confirm bulk delete (executes after confirmation)
  const confirmBulkDelete = useCallback(async () => {
    if (findingIdsToDelete.length === 0) {
      setBulkDeleteModalOpen(false)
      return
    }
    
    setIsBulkDeleting(true)
    
    try {
      const findingsToDelete = filteredActiveFindings.filter((f) => findingIdsToDelete.includes(f.id))
      
      // Execute all deletes in parallel (skip refetch for each)
      const deletePromises = findingsToDelete.map((finding) =>
        deleteFinding(finding, refetchFunctions, true) // skipRefetch = true
      )
      
      const results = await Promise.allSettled(deletePromises)
      
      let successCount = 0
      let errorCount = 0
      const errors: string[] = []

      results.forEach((result, index) => {
        if (result.status === "fulfilled" && result.value.success) {
          successCount++
        } else {
          errorCount++
          const finding = findingsToDelete[index]
          const errorMsg = result.status === "fulfilled" 
            ? result.value.error || "Failed"
            : result.reason?.message || "Failed"
          errors.push(`${finding.id}: ${errorMsg}`)
        }
      })

      // Refetch once after all operations complete
      if (successCount > 0) {
        const section = findingsToDelete[0]?.section
        const refetchFn = getRefetchFunction(section)
        if (refetchFn) {
          try {
            store.dispatch(clearCache())
            await new Promise(resolve => setTimeout(resolve, 1000))
            await refetchFn()
          } catch (error) {
            // Still show success toast even if refetch fails
          }
        }
      }

      if (errorCount === 0) {
        toast({
          title: "Success",
          description: `${successCount} finding${successCount > 1 ? "s" : ""} deleted successfully`,
        })
      } else {
          toast({
          title: "Partial Success",
          description: `${successCount} deleted, ${errorCount} failed. ${errors.slice(0, 3).join(". ")}${errors.length > 3 ? "..." : ""}`,
            variant: "destructive",
          })
      }

      // Close details panel if deleted finding was selected
      if (findingIdsToDelete.includes(selectedFindingId)) {
        setSelectedFindingId("")
        setIsDetailsOpen(false)
      }

      setBulkDeleteModalOpen(false)
      setFindingIdsToDelete([])
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "Failed to delete findings",
        variant: "destructive",
      })
    } finally {
      setIsBulkDeleting(false)
    }
  }, [findingIdsToDelete, filteredActiveFindings, refetchFunctions, selectedFindingId, toast])

  // Handle bulk severity change
  const handleBulkSeverityChange = useCallback(async (findingIds: string[], severity: string) => {
    if (findingIds.length === 0 || !severity) return

    setIsBulkUpdating(true)
    
    try {
      const findingsToUpdate = filteredActiveFindings.filter((f) => findingIds.includes(f.id))
      
      // Execute all updates in parallel (skip refetch for each)
      const updatePromises = findingsToUpdate.map((finding) => {
        // Get the correct URL/domain value based on section
        let urlValue = ""
        if (finding.section === "Domain Watch") {
          urlValue = resolveDomainWatchUpdateValue(finding)
        } else if (finding.section === "Email Fraud") {
          urlValue = finding.emailAddress || finding.url || ""
        } else {
          urlValue = finding.url || ""
        }

        return updateFinding(
          finding,
          {
            url: urlValue,
            tags: finding.metadata?.tags?.join(", ") || "",
            severity: severity,
            organizationId: extractOrgIdFromFinding(finding, availableOrganizations[0]?.id || selectedOrganizationId),
          },
          refetchFunctions,
          true, // skipRefetch = true
        )
      })
      
      const results = await Promise.allSettled(updatePromises)
      
      let successCount = 0
      let errorCount = 0
      const errors: string[] = []

      results.forEach((result, index) => {
        if (result.status === "fulfilled" && result.value.success) {
          successCount++
        } else {
          errorCount++
          const finding = findingsToUpdate[index]
          const errorMsg = result.status === "fulfilled" 
            ? result.value.error || "Failed"
            : result.reason?.message || "Failed"
          errors.push(`${finding.id}: ${errorMsg}`)
        }
      })

      // Refetch once after all operations complete
      if (successCount > 0) {
        const section = findingsToUpdate[0]?.section
        const refetchFn = getRefetchFunction(section)
        if (refetchFn) {
          try {
            store.dispatch(clearCache())
            await new Promise(resolve => setTimeout(resolve, 1000))
            await refetchFn()
          } catch (error) {
            // Still show success toast even if refetch fails
          }
        }
      }

      if (errorCount === 0) {
        toast({
          title: "Success",
          description: `Severity updated to ${severity} for ${successCount} finding${successCount > 1 ? "s" : ""}`,
        })
        } else {
          toast({
          title: "Partial Success",
          description: `${successCount} updated, ${errorCount} failed. ${errors.slice(0, 3).join(". ")}${errors.length > 3 ? "..." : ""}`,
            variant: "destructive",
          })
      }
      } catch (error: any) {
        toast({
          title: "Error",
        description: error?.message || "Failed to update severity",
          variant: "destructive",
        })
      } finally {
      setIsBulkUpdating(false)
    }
  }, [filteredActiveFindings, refetchFunctions, availableOrganizations, selectedOrganizationId, toast])

  // Handle bulk status change
  const handleBulkStatusChange = useCallback(async (findingIds: string[], status: string) => {
    if (findingIds.length === 0 || !status) return

    setIsBulkUpdating(true)
    
    try {
      const findingsToUpdate = filteredActiveFindings.filter((f) => findingIds.includes(f.id))
      
      // Execute all status updates in parallel (skip refetch for each)
      const updatePromises = findingsToUpdate.map((finding) =>
        updateFindingStatus(finding, status, refetchFunctions, true) // skipRefetch = true
      )
      
      const results = await Promise.allSettled(updatePromises)
      
      let successCount = 0
      let errorCount = 0
      const errors: string[] = []

      results.forEach((result, index) => {
        if (result.status === "fulfilled" && result.value.success) {
          successCount++
          const finding = findingsToUpdate[index]
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
            [finding.id]: status,
          }))
        } else {
          errorCount++
          const finding = findingsToUpdate[index]
          const errorMsg = result.status === "fulfilled" 
            ? result.value.error || "Failed"
            : result.reason?.message || "Failed"
          errors.push(`${finding.id}: ${errorMsg}`)
        }
      })

      // Refetch once after all operations complete
      if (successCount > 0) {
        const section = findingsToUpdate[0]?.section
        const refetchFn = getRefetchFunction(section)
        if (refetchFn) {
          try {
            store.dispatch(clearCache())
            await new Promise(resolve => setTimeout(resolve, 1000))
            await refetchFn()
          } catch (error) {
            // Still show success toast even if refetch fails
          }
        }
      }

      if (errorCount === 0) {
        toast({
          title: "Success",
          description: `Status updated to ${status} for ${successCount} finding${successCount > 1 ? "s" : ""}`,
        })
      } else {
        toast({
          title: "Partial Success",
          description: `${successCount} updated, ${errorCount} failed. ${errors.slice(0, 3).join(". ")}${errors.length > 3 ? "..." : ""}`,
          variant: "destructive",
        })
      }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
      setIsBulkUpdating(false)
    }
  }, [filteredActiveFindings, refetchFunctions, toast])

  // Handle bulk tag add/remove
  const handleBulkTagChange = useCallback(
    async (findingIds: string[], tagsToAdd: string[], tagsToRemove: string[] = []) => {
      if (findingIds.length === 0 || (tagsToAdd.length === 0 && tagsToRemove.length === 0)) return

      setIsBulkUpdating(true)

      try {
        const findingsToUpdate = filteredActiveFindings.filter((finding) => findingIds.includes(finding.id))
        const removeLookup = new Set(tagsToRemove.map((tag) => tag.trim().toLowerCase()).filter(Boolean))
        const addList = Array.from(new Set(tagsToAdd.map((tag) => tag.trim()).filter(Boolean)))

        const updatePromises = findingsToUpdate.map((finding) => {
          const existingTags = getFindingTags(finding).map((tag) => String(tag || "").trim()).filter(Boolean)
          const nextTagsByLower = new Map<string, string>()

          existingTags.forEach((tag) => {
            const key = tag.toLowerCase()
            if (removeLookup.has(key)) return
            if (!nextTagsByLower.has(key)) nextTagsByLower.set(key, tag)
          })

          addList.forEach((tag) => {
            const key = tag.toLowerCase()
            if (!nextTagsByLower.has(key)) nextTagsByLower.set(key, tag)
          })

          const nextTags = Array.from(nextTagsByLower.values())

          let urlValue = ""
          if (finding.section === "Domain Watch") {
            urlValue = resolveDomainWatchUpdateValue(finding)
          } else if (finding.section === "Email Fraud") {
            urlValue = finding.emailAddress || finding.url || ""
          } else {
            urlValue = finding.url || ""
          }

          return updateFinding(
            finding,
            {
              url: urlValue,
              tags: nextTags.join(", "),
              severity: finding.severity || "Medium",
              organizationId: extractOrgIdFromFinding(finding, availableOrganizations[0]?.id || selectedOrganizationId),
            },
            refetchFunctions,
            true,
          )
        })

        const results = await Promise.allSettled(updatePromises)

        let successCount = 0
        let errorCount = 0
        const errors: string[] = []

        results.forEach((result, index) => {
          if (result.status === "fulfilled" && result.value.success) {
            successCount++
          } else {
            errorCount++
            const finding = findingsToUpdate[index]
            const errorMsg =
              result.status === "fulfilled" ? result.value.error || "Failed" : result.reason?.message || "Failed"
            errors.push(`${finding.id}: ${errorMsg}`)
          }
        })

        if (successCount > 0) {
          const section = findingsToUpdate[0]?.section
          const refetchFn = getRefetchFunction(section)
          if (refetchFn) {
            try {
              store.dispatch(clearCache())
              await new Promise((resolve) => setTimeout(resolve, 1000))
              await refetchFn()
            } catch {
              // still return success state if updates were applied
            }
          }
        }

        if (errorCount === 0) {
          toast({
            title: "Success",
            description: `Tags updated for ${successCount} finding${successCount > 1 ? "s" : ""}.`,
          })
        } else {
          toast({
            title: "Partial Success",
            description: `${successCount} updated, ${errorCount} failed. ${errors.slice(0, 3).join(". ")}${errors.length > 3 ? "..." : ""}`,
            variant: "destructive",
          })
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update tags",
          variant: "destructive",
        })
      } finally {
        setIsBulkUpdating(false)
      }
    },
    [
      availableOrganizations,
      filteredActiveFindings,
      getFindingTags,
      getRefetchFunction,
      refetchFunctions,
      selectedOrganizationId,
      toast,
    ],
  )

  // Handle status change
  const handleFindingStatusChange = useCallback(
    async (findingId: string, nextStatus: string) => {
    const finding = allFindings.find((f) => f.id === findingId)
    const currentStatus = statusOverrides[findingId] ?? finding?.status
    
      if (!finding) return

      // Check if it's an API-managed section
      const apiSections = [
        "Domain Watch",
        "Social Media",
        "Data Exposure",
        "Malicious Sites",
        "Fake Ads",
        "Fake Hiring",
        "Rogue Apps",
        "Lead Generation",
        "Email Fraud",
        "Fake Location",
        "Malware",
      ]

      if (apiSections.includes(finding.section)) {
      setIsUpdatingStatus(findingId)
      
      try {
          const result = await updateFindingStatus(finding, nextStatus, refetchFunctions)
        
          if (!result.success) {
          toast({
            title: "Error",
              description: result.error || "Failed to update status",
            variant: "destructive",
          })
          return
        }
        
        // Update local state
        setStatusOverrides((prev) => ({
          ...prev,
          [findingId]: nextStatus,
        }))
        
        toast({
          title: "Success",
          description: "Status updated successfully",
        })
      } catch (error: any) {
        toast({
          title: "Error",
          description: error?.message || "Failed to update status",
          variant: "destructive",
        })
      } finally {
        setIsUpdatingStatus(null)
      }
      return
    }
    
    // For other findings, just update local state
    setStatusOverrides((prev) => ({
      ...prev,
      [findingId]: nextStatus,
    }))

      // Handle promotion to incident for non-API sections
      if (nextStatus === "Approved" && currentStatus !== "Approved") {
        const incidentType = normalizeIncidentType(finding.metadata?.type || finding.subsection || finding.section)
      const incidentStatus = getInitialIncidentStatus(activeOrgId, incidentType)
      const timestamp = new Date().toISOString()
      const incidentId = finding.id.replace("FND-", "")
      addPromotedIncident({
        id: incidentId,
        findingId: finding.id,
        title: finding.title,
          summary: finding.evidence?.text || "",
        url: finding.url,
          platformSource: finding.metadata?.platformSource || finding.metadata?.platform || "unknown",
          platform: finding.metadata?.platform || "",
        organizationId: activeOrgId,
        organizationName: activeOrgName,
        severity: finding.severity,
        status: incidentStatus,
        type: incidentType,
        source: normalizeThreatHubDetectionSource(finding.reportedBy),
        added: timestamp,
        modified: timestamp,
        promotionTimestamp: timestamp,
          screenshots: finding.evidence?.screenshots || [],
        comments: [],
        timeline: [
          {
            id: `t-${incidentId}-promotion`,
            type: "created",
            label: `Promoted from Workspace as ${incidentStatus}`,
            time: timestamp,
          },
        ],
      })
      toast({
        title: "Finding promoted",
        description: enablePreAuthorizationRules
          ? `Incident starts as ${incidentStatus}.`
          : "Incident starts as In-Review.",
      })
    }
    },
    [allFindings, statusOverrides, refetchFunctions, activeOrgId, activeOrgName, toast],
  )

  // Open manual create dialog
  const openManualCreate = useCallback((section: string, subsection: string) => {
    setFormSection(section)
    setFormSubsection(subsection)
    setIsEditingFinding(false)
    setEditingFinding(null)
    setFormUrl("")
    setFormTags("")
    setFormReportedBy(DEFAULT_REPORTED_BY)
    // Use config default severity and status
    const config = getFindingConfig(section, subsection)
    setFormSeverity(config?.defaultSeverity || "Medium")
    const apiStatus = config?.defaultValues?.status || "MONITOR"
    setFormStatus(apiToStatusMap[apiStatus] || "Monitoring")
    setFormOrganizationId(availableOrganizations[0]?.id || null)
    setShowDialog(true)
  }, [availableOrganizations, apiToStatusMap])

  // Get loading state for current section
  const isLoadingCurrentSection = useMemo(() => {
    const loadingMap: Record<string, boolean> = {
      "Domain Watch": isLoadingDomainWatch,
      "Social Media": isLoadingSocialMedia,
      "Data Exposure": isLoadingDataExposure,
      "Malicious Sites": isLoadingMaliciousSites,
      "Fake Ads": isLoadingFakeAds,
      "Fake Hiring": isLoadingFakeHiring,
      "Rogue Apps": isLoadingRogueApps,
      "Lead Generation": isLoadingLeadGeneration,
      "Email Fraud": isLoadingEmailFraud,
      "Fake Location": isLoadingFakeLocation,
      "Malware": isLoadingMalware,
    }
    return loadingMap[currentSection.label] || false
  }, [
    currentSection.label,
    isLoadingDomainWatch,
    isLoadingSocialMedia,
    isLoadingDataExposure,
    isLoadingMaliciousSites,
    isLoadingFakeAds,
    isLoadingFakeHiring,
    isLoadingRogueApps,
    isLoadingLeadGeneration,
    isLoadingEmailFraud,
    isLoadingFakeLocation,
    isLoadingMalware,
  ])

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-balance">Workspace</h1>
        <p className="text-sm text-muted-foreground">Turning digital noise into tailored brand intelligence</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {appliedOrgIds.length > 0 && (
          <Badge variant="outline">Orgs: {appliedOrgIds.join(", ")}</Badge>
        )}
        {(appliedDateRange.from || appliedDateRange.to) && (
          <Badge variant="outline">
            Date: {appliedDateRange.from || "Any"} → {appliedDateRange.to || "Any"}
          </Badge>
        )}
        {appliedCategory && <Badge variant="outline">Category: {appliedCategory}</Badge>}
        {tagFilter !== "all" && <Badge variant="outline">Tag: {tagFilter}</Badge>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
        <WorkspaceSidebar
          sections={workspaceSections}
          activeSection={activeSection}
          onSectionChange={(section) => {
            setActiveSection(section)
                    setActiveSubsection("")
                  }}
        />

        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 pt-6 pb-4">
              {/* Section Heading and Subheading */}
              <div className="space-y-2">
                <CardTitle className="text-lg">{currentSection.label}</CardTitle>
                <p className="text-sm text-muted-foreground">{currentSection.description}</p>
              </div>
              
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
            </CardContent>
            
            <WorkspaceFilters
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              tagFilter={tagFilter}
              onTagFilterChange={setTagFilter}
              tagOptions={inventoryTagOptions}
              isLoadingTagOptions={isLoadingTagInventory}
              dateRangePreset={dateRangePreset}
              onDateRangePresetChange={setDateRangePreset}
              customDateRange={customDateRange}
              onCustomDateRangeChange={setCustomDateRange}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              statusCounts={statusCounts}
              baseFilteredFindingsLength={baseFilteredFindings.length}
              onClearFilters={() => {
                    setStatusFilter("All")
                    setTagFilter("all")
                    setDateRangePreset("Last year")
                    setCustomDateRange({ from: "", to: "" })
                    setSearchQuery("")
                  }}
              onAddFinding={canAddFinding ? () => {
                    const subsection = currentSection.subsections.length === 0 ? "" : resolvedActiveSubsection
                    openManualCreate(currentSection.label, subsection)
                  } : undefined}
            />
            <CardContent className="space-y-6 -mt-1 pt-0">
              <div className="space-y-4">
                {currentSection.label === "Domain Watch" ? (
                  <DomainWatchFindingTable
                    findings={sortedFindings}
                    selectedFindingId={selectedFindingId}
                    onFindingSelect={(id) => {
                      setSelectedFindingId(id)
                      setIsDetailsOpen(true)
                    }}
                    statusOverrides={statusOverrides}
                    onStatusChange={handleFindingStatusChange}
                    isUpdatingStatus={isUpdatingStatus}
                    onEdit={handleEditFinding}
                    onDelete={handleDeleteFinding}
                    isDeletingFinding={isDeletingFinding}
                    isLoading={isLoadingCurrentSection}
                    canEdit={canEditFinding}
                    canApproveReject={canApproveRejectWorkspaceFindings}
                    getFindingTags={getFindingTags}
                    getTagColor={getTagColor}
                    paginationMode={isAllOrganizationsMode ? "server" : "client"}
                    currentPage={serverCurrentPage}
                    itemsPerPage={serverItemsPerPage}
                    totalItems={currentSectionTotalItems}
                    onPageChange={setServerCurrentPage}
                    onItemsPerPageChange={(value) => {
                      setServerItemsPerPage(value)
                      setServerCurrentPage(1)
                    }}
                    onBulkDelete={handleBulkDeleteRequest}
                    onBulkSeverityChange={handleBulkSeverityChange}
                    onBulkStatusChange={handleBulkStatusChange}
                    onBulkTagChange={handleBulkTagChange}
                    bulkTagOptions={inventoryTagOptions}
                    isLoadingBulkTagOptions={isLoadingTagInventory}
                    isBulkDeleting={isBulkDeleting}
                    isBulkUpdating={isBulkUpdating}
                  />
                ) : (
                <FindingTable
                  findings={sortedFindings}
                  selectedFindingId={selectedFindingId}
                  onFindingSelect={(id) => {
                    setSelectedFindingId(id)
                                    setIsDetailsOpen(true)
                                  }}
                  statusOverrides={statusOverrides}
                  onStatusChange={handleFindingStatusChange}
                  isUpdatingStatus={isUpdatingStatus}
                  onEdit={handleEditFinding}
                  onDelete={handleDeleteFinding}
                  isDeletingFinding={isDeletingFinding}
                  availableSubsections={availableSubsections}
                  activeSubsection={resolvedActiveSubsection}
                  onSubsectionChange={setActiveSubsection}
                  isLoading={isLoadingCurrentSection}
                  onBulkDelete={handleBulkDeleteRequest}
                  onBulkSeverityChange={handleBulkSeverityChange}
                  onBulkStatusChange={handleBulkStatusChange}
                  onBulkTagChange={handleBulkTagChange}
                  bulkTagOptions={inventoryTagOptions}
                  isLoadingBulkTagOptions={isLoadingTagInventory}
                  getTagColor={getTagColor}
                  getFindingTags={getFindingTags}
                  onTagClick={setTagFilter}
                  isBulkDeleting={isBulkDeleting}
                  isBulkUpdating={isBulkUpdating}
                  sortColumn={sortColumn}
                  sortDirection={sortDirection}
                  onSortChange={(column, direction) => {
                    setSortColumn(column)
                    setSortDirection(direction)
                  }}
                  canEdit={canEditFinding}
                  canApproveReject={canApproveRejectWorkspaceFindings}
                  paginationMode={isAllOrganizationsMode ? "server" : "client"}
                  currentPage={serverCurrentPage}
                  itemsPerPage={serverItemsPerPage}
                  totalItems={currentSectionTotalItems}
                  onPageChange={setServerCurrentPage}
                  onItemsPerPageChange={(value) => {
                    setServerItemsPerPage(value)
                    setServerCurrentPage(1)
                  }}
                />
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <FindingDetailPanel
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        finding={selectedFinding}
        isLoadingDomainDetails={isLoadingDomainDetails}
        domainDetails={domainDetails}
        reportedBy={selectedFinding ? normalizeReportedBy(selectedFinding.reportedBy) : null}
        getTagColor={getTagColor}
      />

      <FindingFormDialog
        isOpen={showDialog}
        onOpenChange={setShowDialog}
        isEditing={isEditingFinding}
        formSection={formSection}
        formSubsection={formSubsection}
        formUrl={formUrl}
        formTags={formTags}
        formSeverity={formSeverity}
        formStatus={formStatus}
        formReportedBy={formReportedBy}
        tagOptions={inventoryTagOptions}
        getTagColor={getTagColor}
        isLoadingTagOptions={isLoadingTagInventory}
        formOrganizationId={formOrganizationId}
        availableOrganizations={availableOrganizations}
        workspaceSections={workspaceSections}
        onSectionChange={(section) => {
          setFormSection(section)
          const subsectionOptions = workspaceSections.find(s => s.label === section)?.subsections || []
          const firstSubsection = subsectionOptions.length > 0 ? subsectionOptions[0] : section
          setFormSubsection(firstSubsection)
          const config = getFindingConfig(section, firstSubsection)
          setFormSeverity(config?.defaultSeverity || "Medium")
          const apiStatus = config?.defaultValues?.status || "MONITOR"
          setFormStatus(apiToStatusMap[apiStatus] || "Monitoring")
        }}
        onSubsectionChange={(subsection) => {
          setFormSubsection(subsection)
          const config = getFindingConfig(formSection, subsection)
          setFormSeverity(config?.defaultSeverity || "Medium")
          const apiStatus = config?.defaultValues?.status || "MONITOR"
          setFormStatus(apiToStatusMap[apiStatus] || "Monitoring")
        }}
        onUrlChange={setFormUrl}
        onTagsChange={setFormTags}
        onSeverityChange={setFormSeverity}
        onStatusChange={setFormStatus}
        onReportedByChange={setFormReportedBy}
        onOrganizationChange={setFormOrganizationId}
        findings={formFindings}
        editingFinding={editingFinding}
        onSubmit={isEditingFinding ? handleUpdateFinding : handleCreateFinding}
        onCancel={() => {
                setShowDialog(false)
                setIsEditingFinding(false)
                setEditingFinding(null)
        setFormUrl("")
        setFormEmail(null)
        setFormReportedBy(DEFAULT_REPORTED_BY)
        setFormTags("")
        const cancelConfig = getFindingConfig(formSection, formSubsection)
        setFormSeverity(cancelConfig?.defaultSeverity || "Medium")
        setFormStatus(cancelConfig?.defaultValues?.status || "Monitoring")
        setFormOrganizationId(availableOrganizations[0]?.id || null)
              }}
        isSubmitting={isCreatingFinding}
        formEmail={formEmail}
        onEmailChange={setFormEmail}
      />

      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setFindingToDelete(null)
        }}
        onConfirm={confirmDeleteFinding}
        title="Delete Finding"
        description={`Are you sure you want to delete "${findingToDelete?.title || findingToDelete?.url || 'this finding'}"? This action cannot be undone and will remove all associated data.`}
        itemName={findingToDelete?.title || findingToDelete?.url || undefined}
        isLoading={isDeletingFinding !== null}
      />

      <DeleteConfirmationModal
        isOpen={bulkDeleteModalOpen}
        onClose={() => {
          setBulkDeleteModalOpen(false)
          setFindingIdsToDelete([])
        }}
        onConfirm={confirmBulkDelete}
        title="Delete Selected Findings"
        description={`Are you sure you want to delete ${findingIdsToDelete.length} finding${findingIdsToDelete.length > 1 ? "s" : ""}? This action cannot be undone and will permanently remove all selected findings and their associated data.`}
        isLoading={isBulkDeleting}
      />
    </div>
  )
}
