"use client"

import Image from "next/image"
import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, Loader2, X, LayoutGrid, Table, Edit, Trash2, Sparkles, Upload, FileSpreadsheet, ChevronDown, ChevronUp, Check, Calendar } from "lucide-react"
import { format } from "date-fns"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { ActiveFilters } from "@/components/ui/active-filters"
import { Pagination } from "@/components/ui/pagination-simple"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { CubeIntelEditorialGuard } from "@/components/cubeintel/cubeintel-permission-guard"
import { useCubeIntelRbac } from "@/hooks/use-cubeintel-rbac"
import { cn, fetchWithAuth, getAuthToken } from "@/lib/utils"
import { formatFetchErrorMessage, formatUserFacingErrorMessage } from "@/lib/user-facing-error-messages"

interface Claim {
  id: string
  title: string
  category: string
  threatActor: string
  content: string
  publishedDate: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
  country?: string
  subregion?: string
  imageUuids?: string[]
  tags?: string[]
  source?: string
  claimUrl?: string
  isManual?: boolean
}

const getCategoryColor = (category: string) => {
  switch (category.toLowerCase()) {
    case "ransomware":
      return "bg-red-500"
    case "data breach":
      return "bg-orange-500"
    case "data leak":
      return "bg-amber-500"
    case "malware":
      return "bg-yellow-500"
    case "ddos attack":
      return "bg-purple-500"
    case "phishing":
      return "bg-blue-500"
    case "defacement":
      return "bg-cyan-500"
    case "combo list":
      return "bg-pink-500"
    case "logs":
      return "bg-indigo-500"
    case "alert":
      return "bg-green-500"
    default:
      return "bg-neutral-600"
  }
}

const truncateText = (text: string, maxLength: number = 150) => {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength).trim() + "..."
}

const formatPublishedDate = (dateString: string) => {
  try {
    const date = new Date(dateString)
    return format(date, "yyyy-MM-dd HH:mm") + " UTC"
  } catch {
    return dateString
  }
}

const formatPublishedDateTable = (dateString: string) => {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return format(date, "MMM dd, yyyy")
  } catch {
    return dateString
  }
}

const CLAIM_CATEGORIES = [
  "Ransomware",
  "Data Breach",
  "Data Leak",
  "Malware",
  "DDoS Attack",
  "Phishing",
  "Defacement",
  "Combo List",
  "Logs",
  "Alert",
] as const

type DateFilterMode = "all" | "last7" | "last30" | "last90" | "last365" | "custom"

function getDateFilterLabel(mode: DateFilterMode) {
  switch (mode) {
    case "last7":
      return "Last 7 days"
    case "last30":
      return "Last 30 days"
    case "last90":
      return "Last 90 days"
    case "last365":
      return "Last year"
    case "custom":
      return "Custom range"
    default:
      return "All dates"
  }
}

function resolvePublishedDateRange(
  mode: DateFilterMode,
  customStartDate: string,
  customEndDate: string
) {
  if (mode === "all") {
    return { start: "", end: "" }
  }

  if (mode === "custom") {
    return { start: customStartDate, end: customEndDate }
  }

  const now = new Date()
  const formatDate = (date: Date) => date.toISOString().slice(0, 10)
  const start = new Date(now)

  if (mode === "last7") {
    start.setDate(now.getDate() - 7)
  } else if (mode === "last30") {
    start.setDate(now.getDate() - 30)
  } else if (mode === "last90") {
    start.setDate(now.getDate() - 90)
  } else if (mode === "last365") {
    start.setDate(now.getDate() - 365)
  }

  return {
    start: formatDate(start),
    end: formatDate(now),
  }
}

function DeferredFilterSelect({
  label,
  value,
  allLabel,
  placeholder,
  options,
  onValueChange,
}: {
  label: string
  value: string
  allLabel: string
  placeholder: string
  options: string[]
  onValueChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)

  const cleanedOptions = useMemo(
    () => options.filter((option) => option && option.trim() !== ""),
    [options]
  )

  const selectedLabel = value === "all"
    ? allLabel
    : cleanedOptions.find((option) => option === value) || value || placeholder

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onValueChange} open={open} onOpenChange={setOpen}>
        <SelectTrigger className="w-full">
          <span className={cn("line-clamp-1 text-left", value === "all" ? "text-muted-foreground" : "")}>
            {selectedLabel}
          </span>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel}</SelectItem>
          {open
            ? cleanedOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))
            : value !== "all" && (
                <SelectItem value={value}>{selectedLabel}</SelectItem>
              )}
        </SelectContent>
      </Select>
    </div>
  )
}

function SearchableFilterSelect({
  label,
  value,
  allLabel,
  placeholder,
  options,
  onValueChange,
}: {
  label: string
  value: string
  allLabel: string
  placeholder: string
  options: string[]
  onValueChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const cleanedOptions = useMemo(
    () => Array.from(new Set(options.filter((option) => option && option.trim() !== ""))),
    [options]
  )

  const selectedLabel = value === "all"
    ? allLabel
    : cleanedOptions.find((option) => option === value) || value || placeholder

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    if (!normalizedQuery) {
      return cleanedOptions
    }

    return cleanedOptions.filter((option) => option.toLowerCase().includes(normalizedQuery))
  }, [cleanedOptions, query])

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            setQuery("")
          }
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-9 w-full justify-between bg-transparent font-normal"
          >
            <span className={cn("truncate text-left", value === "all" ? "text-muted-foreground" : "")}>
              {selectedLabel}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <div className="border-b p-2">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="h-8"
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            <button
              type="button"
              className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left"
              onClick={() => {
                onValueChange("all")
                setOpen(false)
              }}
            >
              <Check className={cn("h-4 w-4 shrink-0", value === "all" ? "opacity-100" : "opacity-0")} />
              <span className="truncate">{allLabel}</span>
            </button>

            {filteredOptions.map((option) => (
              <button
                key={option}
                type="button"
                className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left"
                onClick={() => {
                  onValueChange(option)
                  setOpen(false)
                }}
              >
                <Check className={cn("h-4 w-4 shrink-0", value === option ? "opacity-100" : "opacity-0")} />
                <span className="truncate">{option}</span>
              </button>
            ))}

            {filteredOptions.length === 0 ? (
              <div className="px-2 py-6 text-center text-sm text-muted-foreground">
                No {label.toLowerCase()} found.
              </div>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default function AdversaryClaimsPage() {
  const { canManageAdversaryClaims } = useCubeIntelRbac()
  const [claims, setClaims] = useState<Claim[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const [filterOptions, setFilterOptions] = useState({
    categories: [] as string[],
    threatActors: [] as string[],
    victimRegions: [] as string[],
    victimIndustries: [] as string[],
    victimNames: [] as string[],
    victimDomains: [] as string[],
    countries: [] as string[],
  })
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null)
  const [selectedClaimImages, setSelectedClaimImages] = useState<string[]>([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [imageLoadError, setImageLoadError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"card" | "table">("card")
  const [generatingReport, setGeneratingReport] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [claimToDelete, setClaimToDelete] = useState<Claim | null>(null)
  const [saving, setSaving] = useState(false)
  const [showDeleteSuccess, setShowDeleteSuccess] = useState(false)
  const [deletedClaimName, setDeletedClaimName] = useState("")
  const [showAIReport, setShowAIReport] = useState(false)
  const [aiReportData, setAiReportData] = useState<{
    claim: Claim
    report: string
    generatedAt: string
  } | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [showImportModal, setShowImportModal] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResults, setImportResults] = useState<{
    total: number
    created: number
    failed: number
    errors: Array<{ row: number; error: string }>
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)
  const [showNewClaimModal, setShowNewClaimModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingClaim, setEditingClaim] = useState<Claim | null>(null)
  const [editingImagePreviews, setEditingImagePreviews] = useState<string[]>([])
  const [editingImageFiles, setEditingImageFiles] = useState<File[]>([])
  const [editingExistingImages, setEditingExistingImages] = useState<{ uuid: string; data: string }[]>([])
  const [editingImagesToRemove, setEditingImagesToRemove] = useState<string[]>([])
  const [filters, setFilters] = useState({
    keyword: "",
    category: "all",
    threatActor: "all",
    dateFilterMode: "all" as DateFilterMode,
    customStartDate: "",
    customEndDate: "",
    victimRegion: "all",
    victimIndustry: "all",
    victimName: "all",
    victimDomain: "all",
    country: "all",
    claimType: "all" as "all" | "manual" | "api",
  })
  const [showAdditionalFilters, setShowAdditionalFilters] = useState(false)
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [selectedClaimIds, setSelectedClaimIds] = useState<Set<string>>(new Set())
  const [newClaimForm, setNewClaimForm] = useState({
    claimType: "manual",
    id: "",
    source: "",
    title: "",
    category: "",
    threatActor: "",
    content: "",
    publishedDate: new Date().toISOString().slice(0, 16),
    victimRegion: "",
    victimIndustry: "",
    victimName: "",
    victimDomain: "",
    country: "",
    subregion: "",
    claimUrl: "",
  })
  const [imagePreviews, setImagePreviews] = useState<string[]>([])
  const [imageFiles, setImageFiles] = useState<File[]>([])

  const fetchThreatFeed = useCallback(
    async (pageNum: number = 1) => {
      if (fetchingRef.current) return
      fetchingRef.current = true

      setLoading(true)
      setError(null)

      try {
        const publishedDateRange = resolvePublishedDateRange(
          filters.dateFilterMode,
          filters.customStartDate,
          filters.customEndDate
        )

        const params = new URLSearchParams({
          page: pageNum.toString(),
          limit: itemsPerPage.toString(),
        })

        if (filters.category !== "all") {
          params.append("category", filters.category)
        }
        if (filters.threatActor !== "all") {
          params.append("threatActor", filters.threatActor)
        }
        if (publishedDateRange.start) {
          params.append("publishedDateStart", publishedDateRange.start)
        }
        if (publishedDateRange.end) {
          params.append("publishedDateEnd", publishedDateRange.end)
        }
        if (filters.victimRegion !== "all") {
          params.append("victimRegion", filters.victimRegion)
        }
        if (filters.victimIndustry !== "all") {
          params.append("victimIndustry", filters.victimIndustry)
        }
        if (filters.victimName !== "all") {
          params.append("victimName", filters.victimName)
        }
        if (filters.victimDomain !== "all") {
          params.append("victimDomain", filters.victimDomain)
        }
        if (filters.country !== "all") {
          params.append("country", filters.country)
        }
        if (filters.keyword) {
          params.append("keyword", filters.keyword)
        }
        if (filters.claimType !== "all") {
          params.append("isManual", filters.claimType === "manual" ? "true" : "false")
        }

        if (filterOptions.categories.length === 0) {
          params.append("includeFilterOptions", "true")
        }

        const response = await fetchWithAuth(`/api/threat/feed?${params.toString()}`)

        if (!response.ok) {
          let apiError: string | undefined
          try {
            const errorData = await response.json()
            apiError = errorData.error
          } catch {
            // If JSON parsing fails, use status text
          }
          setError(formatFetchErrorMessage("threat feed", response, apiError))
          setLoading(false)
          fetchingRef.current = false
          return
        }

        const data = await response.json()

        if (data.error && !data.items) {
          setError(data.error)
          setLoading(false)
          fetchingRef.current = false
          return
        }

        if (data.filterOptions) {
          setFilterOptions({
            categories: data.filterOptions.categories || [],
            threatActors: data.filterOptions.threatActors || [],
            victimRegions: data.filterOptions.victimRegions || [],
            victimIndustries: data.filterOptions.victimIndustries || [],
            victimNames: data.filterOptions.victimNames || [],
            victimDomains: data.filterOptions.victimDomains || [],
            countries: data.filterOptions.countries || [],
          })
        }

        setClaims(data.items || [])
        setPage(data.page || 1)
        setTotalPages(data.totalPages || 1)
        setTotal(data.total || 0)
      } catch (err: any) {
        setError(err.message || "Failed to fetch threat feed")
      } finally {
        setLoading(false)
        fetchingRef.current = false
      }
    },
    [filters, filterOptions.categories.length, itemsPerPage]
  )

  useEffect(() => {
    setPage(1)
    setSelectedClaimIds(new Set())
  }, [filters.category, filters.threatActor, filters.dateFilterMode, filters.customStartDate, filters.customEndDate, filters.victimRegion, filters.victimIndustry, filters.victimName, filters.victimDomain, filters.country, filters.keyword, filters.claimType])

  useEffect(() => {
    setPage(1)
  }, [itemsPerPage])

  useEffect(() => {
    fetchThreatFeed(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.category, filters.threatActor, filters.dateFilterMode, filters.customStartDate, filters.customEndDate, filters.victimRegion, filters.victimIndustry, filters.victimName, filters.victimDomain, filters.country, filters.keyword, filters.claimType, itemsPerPage])

  // Load screenshots when user clicks "Load Screenshot" (same API as sample)
  const handleLoadScreenshots = async () => {
    if (!selectedClaim || !selectedClaim.imageUuids || selectedClaim.imageUuids.length === 0) {
      return
    }

    setLoadingImages(true)
    setSelectedClaimImages([])
    setImageLoadError(null)

    try {
      const imagePromises = selectedClaim.imageUuids.map(async (uuid) => {
        try {
          const response = await fetchWithAuth(`/api/threat/image?uuid=${uuid}`)

          if (!response.ok) {
            return null
          }

          const data = await response.json()

          if (data.image) {
            let imageData = data.image
            if (!imageData.startsWith("data:")) {
              imageData = `data:image/png;base64,${imageData}`
            }
            return imageData
          }

          return null
        } catch (err) {
          return null
        }
      })

      const images = await Promise.all(imagePromises)
      const validImages = images.filter((img): img is string => img !== null)

      if (validImages.length === 0 && selectedClaim.imageUuids.length > 0) {
        setImageLoadError("Failed to load screenshots. They may not be available.")
      } else if (validImages.length < selectedClaim.imageUuids.length) {
        setImageLoadError(`Loaded ${validImages.length} of ${selectedClaim.imageUuids.length} screenshots.`)
      }

      setSelectedClaimImages(validImages)
    } catch (err) {
      setImageLoadError("An error occurred while loading screenshots. Please try again.")
    } finally {
      setLoadingImages(false)
    }
  }

  useEffect(() => {
    if (!selectedClaim) {
      setSelectedClaimImages([])
      setLoadingImages(false)
      setImageLoadError(null)
      setZoomedImage(null)
      setZoomLevel(1)
      return
    }
  }, [selectedClaim])

  useEffect(() => {
    setSelectedClaimIds((prev) => {
      if (prev.size === 0) return prev
      const currentClaimIds = new Set(claims.map((claim) => claim.id))
      const cleaned = new Set<string>()
      prev.forEach((id) => {
        if (currentClaimIds.has(id)) {
          cleaned.add(id)
        }
      })
      return cleaned.size === prev.size ? prev : cleaned
    })
  }, [claims])

  // Escape key closes zoom modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && zoomedImage) {
        setZoomedImage(null)
        setZoomLevel(1)
      }
      if (e.key === "Escape" && showAIReport) {
        setShowAIReport(false)
        setAiReportData(null)
        setReportError(null)
      }
      if (e.key === "Escape" && showDeleteSuccess) {
        setShowDeleteSuccess(false)
        setDeletedClaimName("")
      }
      if (e.key === "Escape" && showImportModal) {
        setShowImportModal(false)
        setImportFile(null)
        setImportResults(null)
        setImportError(null)
      }
      if (e.key === "Escape" && showBulkDeleteConfirm) {
        setShowBulkDeleteConfirm(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [zoomedImage, showAIReport, showDeleteSuccess, showImportModal, showBulkDeleteConfirm])

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length > 0) {
      const newFiles = [...imageFiles, ...files]
      setImageFiles(newFiles)

      const newPreviews: string[] = []
      let loadedCount = 0

      files.forEach((file) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          newPreviews.push(reader.result as string)
          loadedCount++
          if (loadedCount === files.length) {
            setImagePreviews((prev) => [...prev, ...newPreviews])
          }
        }
        reader.readAsDataURL(file)
      })
    }
    e.target.value = ""
  }

  const handleRemoveImage = (index: number) => {
    setImagePreviews((prev) => prev.filter((_, i) => i !== index))
    setImageFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const resetNewClaimForm = () => {
    setNewClaimForm({
      claimType: "manual",
      id: "",
      source: "",
      title: "",
      category: "",
      threatActor: "",
      content: "",
      publishedDate: new Date().toISOString().slice(0, 16),
      victimRegion: "",
      victimIndustry: "",
      victimName: "",
      victimDomain: "",
      country: "",
      subregion: "",
      claimUrl: "",
    })
    setImagePreviews([])
    setImageFiles([])
  }

  const handleCreateClaim = async () => {
    if (!canManageAdversaryClaims) return

    if (!newClaimForm.title || !newClaimForm.category || !newClaimForm.threatActor || !newClaimForm.content) {
      alert("Please fill in all required fields")
      return
    }

    if (newClaimForm.claimType === "api") {
      const normalizedId = newClaimForm.id.trim().toUpperCase()
      if (!normalizedId) {
        alert("Please provide the Falcon claim ID for API claims")
        return
      }

      if (!newClaimForm.source) {
        alert("Please select a source for API claims")
        return
      }
    }

    setSaving(true)
    try {
      const images = imagePreviews.length > 0 ? imagePreviews : undefined
      const normalizedApiId = newClaimForm.claimType === "api"
        ? newClaimForm.id.trim().toUpperCase()
        : undefined

      const response = await fetchWithAuth("/api/threat/claim", {
        method: "POST",
        body: JSON.stringify({
          claimType: newClaimForm.claimType,
          id: normalizedApiId,
          source: newClaimForm.claimType === "api" ? newClaimForm.source : undefined,
          title: newClaimForm.title,
          category: newClaimForm.category,
          threatActor: newClaimForm.threatActor,
          content: newClaimForm.content,
          publishedDate: new Date(newClaimForm.publishedDate).toISOString(),
          victimRegion: newClaimForm.victimRegion || undefined,
          victimIndustry: newClaimForm.victimIndustry || undefined,
          victimName: newClaimForm.victimName || undefined,
          victimDomain: newClaimForm.victimDomain || undefined,
          country: newClaimForm.country || undefined,
          subregion: newClaimForm.subregion || undefined,
          claimUrl: newClaimForm.claimUrl || undefined,
          image: images,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        alert(errorData.error || "Failed to create claim")
        setSaving(false)
        return
      }

      setShowNewClaimModal(false)
      resetNewClaimForm()
      setPage(1)
      fetchThreatFeed(1)
    } catch (err: any) {
      alert(err.message || "Failed to create claim")
    } finally {
      setSaving(false)
    }
  }

  const handleEditClick = async (claim: Claim) => {
    if (!canManageAdversaryClaims) return

    if (!claim.isManual) {
      alert("API claims cannot be edited. Only manually added claims can be modified.")
      return
    }

    setEditingClaim(claim)
    setEditingImagePreviews([])
    setEditingImageFiles([])
    setEditingImagesToRemove([])

    if (claim.imageUuids && claim.imageUuids.length > 0) {
      setEditingExistingImages([])
      const existingImages: { uuid: string; data: string }[] = []

      try {
        const imagePromises = claim.imageUuids.map(async (uuid) => {
          try {
            const response = await fetchWithAuth(`/api/threat/image?uuid=${uuid}`)
            if (response.ok) {
              const data = await response.json()
              if (data.image) {
                let imageData = data.image
                if (!imageData.startsWith("data:")) {
                  imageData = `data:image/png;base64,${imageData}`
                }
                return { uuid, data: imageData }
              }
            }
          } catch {
            // ignore and skip image
          }
          return null
        })

        const results = await Promise.all(imagePromises)
        results.forEach((result) => {
          if (result) existingImages.push(result)
        })
        setEditingExistingImages(existingImages)
      } catch {
        setEditingExistingImages([])
      }
    } else {
      setEditingExistingImages([])
    }

    setShowEditModal(true)
    setSelectedClaim(null)
  }

  const handleEditImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length > 0) {
      const newFiles = [...editingImageFiles, ...files]
      setEditingImageFiles(newFiles)

      const newPreviews: string[] = []
      let loadedCount = 0

      files.forEach((file) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          newPreviews.push(reader.result as string)
          loadedCount++
          if (loadedCount === files.length) {
            setEditingImagePreviews((prev) => [...prev, ...newPreviews])
          }
        }
        reader.readAsDataURL(file)
      })
    }
    e.target.value = ""
  }

  const handleRemoveEditImage = (index: number, isExisting: boolean, uuid?: string) => {
    if (isExisting && uuid) {
      setEditingImagesToRemove((prev) => [...prev, uuid])
      setEditingExistingImages((prev) => prev.filter((img) => img.uuid !== uuid))
    } else {
      setEditingImagePreviews((prev) => prev.filter((_, i) => i !== index))
      setEditingImageFiles((prev) => prev.filter((_, i) => i !== index))
    }
  }

  const handleSaveEdit = async () => {
    if (!canManageAdversaryClaims) return
    if (!editingClaim) return

    if (!editingClaim.title || !editingClaim.category || !editingClaim.threatActor || !editingClaim.content) {
      alert("Please fill in all required fields")
      return
    }

    if (!editingClaim.isManual) {
      alert("Only manual claims can be edited")
      return
    }

    setSaving(true)
    try {
      const newImages = editingImagePreviews.length > 0 ? editingImagePreviews : undefined
      const removeUuids = editingImagesToRemove.length > 0 ? editingImagesToRemove : undefined

      const response = await fetchWithAuth(`/api/threat/claim/${editingClaim.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: editingClaim.title,
          category: editingClaim.category,
          threatActor: editingClaim.threatActor,
          content: editingClaim.content,
          publishedDate: editingClaim.publishedDate,
          victimRegion: editingClaim.victimRegion || undefined,
          victimIndustry: editingClaim.victimIndustry || undefined,
          victimName: editingClaim.victimName || undefined,
          victimDomain: editingClaim.victimDomain || undefined,
          country: editingClaim.country || undefined,
          subregion: editingClaim.subregion || undefined,
          claimUrl: editingClaim.claimUrl || undefined,
          image: newImages,
          removeImageUuids: removeUuids,
        }),
      })

      if (!response.ok) {
        let apiError: string | undefined
        try {
          const errorData = await response.json()
          apiError = errorData.error
        } catch {
          try {
            apiError = await response.text()
          } catch {
            apiError = undefined
          }
        }
        alert(formatFetchErrorMessage("claim update", response, apiError ?? "Failed to update claim"))
        setSaving(false)
        return
      }

      try {
        await response.json()
      } catch {
        // empty response is fine
      }

      setShowEditModal(false)
      setEditingClaim(null)
      fetchThreatFeed(page)
    } catch (err: any) {
      alert(err.message || "Failed to update claim")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteClick = (claim: Claim) => {
    if (!canManageAdversaryClaims) return

    setClaimToDelete(claim)
    setShowDeleteConfirm(true)
    setSelectedClaim(null)
  }

  const confirmDelete = async () => {
    if (!canManageAdversaryClaims) return
    if (!claimToDelete) return

    if (!claimToDelete.isManual) {
      alert("Only manual claims can be deleted")
      setShowDeleteConfirm(false)
      setClaimToDelete(null)
      return
    }

    setSaving(true)
    try {
      const response = await fetchWithAuth(`/api/threat/claim/${claimToDelete.id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const errorData = await response.json()
        alert(errorData.error || "Failed to delete claim")
        setSaving(false)
        return
      }

      const deletedName = claimToDelete.title
      setSelectedClaimIds((prev) => {
        const newSet = new Set(prev)
        newSet.delete(claimToDelete.id)
        return newSet
      })
      setShowDeleteConfirm(false)
      setClaimToDelete(null)
      setSelectedClaim(null)
      setDeletedClaimName(deletedName)
      setShowDeleteSuccess(true)
      fetchThreatFeed(page)
    } catch (err: any) {
      alert(err.message || "Failed to delete claim")
    } finally {
      setSaving(false)
    }
  }

  const toggleClaimSelection = (claimId: string, isManual: boolean) => {
    if (!canManageAdversaryClaims) return
    if (!isManual) return

    setSelectedClaimIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(claimId)) {
        newSet.delete(claimId)
      } else {
        newSet.add(claimId)
      }
      return newSet
    })
  }

  const selectAllManualClaims = () => {
    if (!canManageAdversaryClaims) return
    const manualClaimIds = claims.filter((claim) => claim.isManual).map((claim) => claim.id)
    setSelectedClaimIds(new Set(manualClaimIds))
  }

  const deselectAll = () => {
    setSelectedClaimIds(new Set())
  }

  const handleBulkDelete = async () => {
    if (!canManageAdversaryClaims) return
    if (selectedClaimIds.size === 0) return

    setSaving(true)
    try {
      const deletePromises = Array.from(selectedClaimIds).map(async (claimId) => {
        try {
          const response = await fetchWithAuth(`/api/threat/claim/${claimId}`, {
            method: "DELETE",
          })
          return response.ok
        } catch {
          return false
        }
      })

      const results = await Promise.all(deletePromises)
      const successCount = results.filter(Boolean).length
      const failedCount = results.length - successCount

      if (successCount > 0) {
        setSelectedClaimIds(new Set())
        setShowBulkDeleteConfirm(false)
        fetchThreatFeed(page)

        if (failedCount > 0) {
          alert(`Deleted ${successCount} claim(s). ${failedCount} claim(s) failed to delete.`)
        } else {
          setDeletedClaimName(`${successCount} claim(s)`)
          setShowDeleteSuccess(true)
        }
      } else {
        alert("Failed to delete claims. Please try again.")
      }
    } catch (err: any) {
      alert(err.message || "Failed to delete claims")
    } finally {
      setSaving(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canManageAdversaryClaims) return
    const file = e.target.files?.[0]
    if (file) {
      const fileName = file.name.toLowerCase()
      const isValidType = fileName.endsWith(".xlsx") || fileName.endsWith(".csv") || fileName.endsWith(".xls")

      if (!isValidType) {
        alert("Invalid file type. Please upload .xlsx or .csv file")
        e.target.value = ""
        return
      }

      const MAX_FILE_SIZE = 5 * 1024 * 1024
      if (file.size > MAX_FILE_SIZE) {
        alert("File size exceeds 5MB limit")
        e.target.value = ""
        return
      }

      setImportFile(file)
      setImportError(null)
      setImportResults(null)
    }
  }

  const handleImportClaims = async () => {
    if (!canManageAdversaryClaims) return
    if (!importFile) {
      alert("Please select a file to import")
      return
    }

    setImporting(true)
    setImportError(null)
    setImportResults(null)

    try {
      const formData = new FormData()
      formData.append("file", importFile)

      const token = getAuthToken()

      const response = await fetch("/api/threat/claim/import", {
        method: "POST",
        headers: token ? {
          Authorization: `Bearer ${token}`,
        } : {},
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        setImportError(errorData.error || "Failed to import claims")
        setImporting(false)
        return
      }

      const data = await response.json()

      if (data.success) {
        setImportResults({
          total: data.total || 0,
          created: data.created || 0,
          failed: data.failed || 0,
          errors: data.errors || [],
        })

        if (data.created > 0) {
          setPage(1)
          fetchThreatFeed(1)
        }
      } else {
        setImportError(data.error || "Import failed")
      }
    } catch (err: any) {
      setImportError(err.message || "Failed to import claims")
    } finally {
      setImporting(false)
    }
  }

  const uniqueThreatActors = filterOptions.threatActors
  const hasAdditionalFiltersActive = useMemo(
    () =>
      filters.victimRegion !== "all" ||
      filters.victimIndustry !== "all" ||
      filters.victimName !== "all" ||
      filters.victimDomain !== "all" ||
      filters.country !== "all",
    [filters.victimRegion, filters.victimIndustry, filters.victimName, filters.victimDomain, filters.country]
  )

  const additionalFilterConfigs = [
    {
      key: "victimRegion",
      label: "Region",
      options: filterOptions.victimRegions,
      allLabel: "All Regions",
    },
    {
      key: "country",
      label: "Country",
      options: filterOptions.countries,
      allLabel: "All Countries",
    },
    {
      key: "victimIndustry",
      label: "Industry",
      options: filterOptions.victimIndustries,
      allLabel: "All Industries",
    },
    {
      key: "victimName",
      label: "Organization",
      options: filterOptions.victimNames,
      allLabel: "All Organizations",
    },
  ] as const

  const activeFilters = []
  if (filters.category !== "all") {
    activeFilters.push({
      key: "category",
      label: "Category",
      value: filters.category,
      onRemove: () => setFilters({ ...filters, category: "all" }),
    })
  }
  if (filters.threatActor !== "all") {
    activeFilters.push({
      key: "threatActor",
      label: "Threat Actor",
      value: filters.threatActor,
      onRemove: () => setFilters({ ...filters, threatActor: "all" }),
    })
  }
  if (filters.dateFilterMode !== "all") {
    const customRangeValue = filters.customStartDate && filters.customEndDate
      ? `${filters.customStartDate} to ${filters.customEndDate}`
      : filters.customStartDate
        ? `From ${filters.customStartDate}`
        : filters.customEndDate
          ? `Until ${filters.customEndDate}`
          : "Custom range"

    activeFilters.push({
      key: "dateFilter",
      label: "Date",
      value: filters.dateFilterMode === "custom" ? customRangeValue : getDateFilterLabel(filters.dateFilterMode),
      onRemove: () =>
        setFilters({
          ...filters,
          dateFilterMode: "all",
          customStartDate: "",
          customEndDate: "",
        }),
    })
  }
  additionalFilterConfigs.forEach((filterConfig) => {
    const value = filters[filterConfig.key]
    if (value !== "all") {
      activeFilters.push({
        key: filterConfig.key,
        label: filterConfig.label,
        value,
        onRemove: () => setFilters({ ...filters, [filterConfig.key]: "all" }),
      })
    }
  })
  if (filters.keyword) {
    activeFilters.push({
      key: "keyword",
      label: "Search",
      value: filters.keyword,
      onRemove: () => setFilters({ ...filters, keyword: "" }),
    })
  }
  if (filters.claimType !== "all") {
    activeFilters.push({
      key: "claimType",
      label: "Claim Type",
      value: filters.claimType === "manual" ? "Manual" : "API Fetched",
      onRemove: () => setFilters({ ...filters, claimType: "all" }),
    })
  }

  const handleClearAllFilters = () => {
    setFilters({
      keyword: "",
      category: "all",
      threatActor: "all",
      dateFilterMode: "all",
      customStartDate: "",
      customEndDate: "",
      victimRegion: "all",
      victimIndustry: "all",
      victimName: "all",
      victimDomain: "all",
      country: "all",
      claimType: "all",
    })
  }

  // Escape HTML entities to prevent XSS
  const escapeHtml = (text: string): string => {
    if (!text) return ""
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return text.replace(/[&<>"']/g, (char) => map[char])
  }

  // Parse markdown bold (**text**) to HTML with HTML escaping for security
  const parseMarkdownBold = (text: string): string => {
    if (!text) return ""
    // First escape HTML entities to prevent XSS
    const escaped = escapeHtml(text)
    // Then convert **text** to <strong>text</strong>
    // Handle multiple occurrences
    return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  }

  // Parse AI report into sections (7 sections as per company requirements)
  const parseAIReport = (report: string) => {
    const sections: {
      executiveSummary?: string
      claimDetails?: string
      victimInformation?: string
      attackTypeAndTechnicalHighlights?: string
      assessment?: string
      visibility?: string
      notesAndLimitations?: string
    } = {}

    // Try to extract sections from structured response
    // Using [\s\S] instead of . with 's' flag for ES2017 compatibility
    
    // 1. Executive Summary
    const execSummaryMatch = report.match(/(?:1\.\s*)?Executive Summary[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:2\.|Claim Details))/i)
    if (execSummaryMatch) {
      sections.executiveSummary = execSummaryMatch[1].trim()
    }

    // 2. Claim Details
    const claimDetailsMatch = report.match(/(?:2\.\s*)?Claim Details[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:3\.|Victim Information))/i)
    if (claimDetailsMatch) {
      sections.claimDetails = claimDetailsMatch[1].trim()
    }

    // 3. Victim Information
    const victimInfoMatch = report.match(/(?:3\.\s*)?Victim Information[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:4\.|Attack Type))/i)
    if (victimInfoMatch) {
      sections.victimInformation = victimInfoMatch[1].trim()
    }

    // 4. Attack Type and Technical Highlights
    const attackTypeMatch = report.match(/(?:4\.\s*)?Attack Type and Technical Highlights[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:5\.|Assessment))/i)
    if (attackTypeMatch) {
      sections.attackTypeAndTechnicalHighlights = attackTypeMatch[1].trim()
    }

    // 5. Assessment
    const assessmentMatch = report.match(/(?:5\.\s*)?Assessment[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:6\.|Visibility))/i)
    if (assessmentMatch) {
      sections.assessment = assessmentMatch[1].trim()
    }

    // 6. Visibility
    const visibilityMatch = report.match(/(?:6\.\s*)?Visibility[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:7\.|Notes and Limitations))/i)
    if (visibilityMatch) {
      sections.visibility = visibilityMatch[1].trim()
    }

    // 7. Notes and Limitations
    const notesMatch = report.match(/(?:7\.\s*)?Notes and Limitations[:\-]?\s*([\s\S]+?)$/i)
    if (notesMatch) {
      sections.notesAndLimitations = notesMatch[1].trim()
    }

    return sections
  }

  const handleAIReport = async (claim: Claim) => {
    setGeneratingReport(true)
    setReportError(null)
    setShowAIReport(true)
    setAiReportData(null)

    try {
      const response = await fetchWithAuth("/api/ai/report", {
        method: "POST",
        body: JSON.stringify({ claimId: claim.id }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to generate AI report")
      }

      const data = await response.json()
      setAiReportData({
        claim: data.claim,
        report: data.report,
        generatedAt: data.generatedAt,
      })
    } catch (err: any) {
      setReportError(err.message || "Failed to generate AI report")
    } finally {
      setGeneratingReport(false)
    }
  }

  const manualClaimsCount = claims.filter((claim) => claim.isManual).length
  const allManualSelected = manualClaimsCount > 0 && claims.filter((claim) => claim.isManual).every((claim) => selectedClaimIds.has(claim.id))
  const selectedManualCount = Array.from(selectedClaimIds).filter((id) =>
    claims.some((claim) => claim.id === id && claim.isManual)
  ).length

  return (
    <CubeIntelEditorialGuard>
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Adversary Claims"
        description="Threat intelligence feed of actor breach claims."
        actions={canManageAdversaryClaims ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowImportModal(true)}>
              <Upload className="w-4 h-4 mr-2" />
              Import Claims
            </Button>
            <Button onClick={() => setShowNewClaimModal(true)}>
              New Claim
            </Button>
          </div>
        ) : undefined}
      />

      {/* Search and Filters - full column width like Rules Lab */}
      <Card className="border-border">
        <CardContent className="p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Search</label>
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search claims by title, content, threat actor, or victim..."
                value={filters.keyword}
                onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
                className="pl-10 w-full"
              />
            </div>
          </div>
          <Collapsible open={showAdditionalFilters} onOpenChange={setShowAdditionalFilters} className="space-y-4">
            <div className={`grid grid-cols-1 md:grid-cols-2 ${canManageAdversaryClaims ? "xl:grid-cols-5" : "xl:grid-cols-4"} gap-4 w-full`}>
              <DeferredFilterSelect
                label="Category"
                value={filters.category}
                allLabel="All Categories"
                placeholder="Category"
                options={filterOptions.categories}
                onValueChange={(value) => setFilters({ ...filters, category: value })}
              />
              <DeferredFilterSelect
                label="Threat Actor"
                value={filters.threatActor}
                allLabel="All Threat Actors"
                placeholder="Threat Actor"
                options={uniqueThreatActors}
                onValueChange={(value) => setFilters({ ...filters, threatActor: value })}
              />
              {canManageAdversaryClaims ? (
                <DeferredFilterSelect
                  label="Claim Type"
                  value={filters.claimType}
                  allLabel="All Claims"
                  placeholder="Claim Type"
                  options={["manual", "api"]}
                  onValueChange={(value) => setFilters({ ...filters, claimType: value as "all" | "manual" | "api" })}
                />
              ) : null}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Date</label>
                <Select
                  value={filters.dateFilterMode}
                  onValueChange={(value) =>
                    setFilters({
                      ...filters,
                      dateFilterMode: value as DateFilterMode,
                      ...(value === "custom"
                        ? {}
                        : {
                            customStartDate: "",
                            customEndDate: "",
                          }),
                    })
                  }
                >
                  <SelectTrigger className="w-full bg-transparent">
                    <div className="flex items-center gap-2 truncate">
                      <Calendar className="h-4 w-4 shrink-0" />
                      <SelectValue placeholder="Select date range">
                        {getDateFilterLabel(filters.dateFilterMode)}
                      </SelectValue>
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All dates</SelectItem>
                    <SelectItem value="last7">Last 7 days</SelectItem>
                    <SelectItem value="last30">Last 30 days</SelectItem>
                    <SelectItem value="last90">Last 90 days</SelectItem>
                    <SelectItem value="last365">Last year</SelectItem>
                    <SelectItem value="custom">Custom range</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Additional Filters</label>
                <CollapsibleTrigger asChild>
                  <Button variant="outline" className="w-full justify-between">
                    <span>
                      {showAdditionalFilters
                        ? "Hide Filters"
                        : hasAdditionalFiltersActive
                          ? "Filters Applied"
                          : "Show Filters"}
                    </span>
                    {showAdditionalFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </Button>
                </CollapsibleTrigger>
              </div>
            </div>
            {filters.dateFilterMode === "custom" ? (
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">From</label>
                    <Input
                      type="date"
                      value={filters.customStartDate}
                      onChange={(e) => setFilters({ ...filters, customStartDate: e.target.value })}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">To</label>
                    <Input
                      type="date"
                      value={filters.customEndDate}
                      onChange={(e) => setFilters({ ...filters, customEndDate: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            ) : null}
            <CollapsibleContent className="rounded-lg border border-border bg-muted/20 p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {additionalFilterConfigs.map((filterConfig) => (
                  filterConfig.options.length > 250 ? (
                    <SearchableFilterSelect
                      key={filterConfig.key}
                      label={filterConfig.label}
                      value={filters[filterConfig.key]}
                      allLabel={filterConfig.allLabel}
                      placeholder={filterConfig.label}
                      options={filterConfig.options}
                      onValueChange={(value) => setFilters({ ...filters, [filterConfig.key]: value })}
                    />
                  ) : (
                    <DeferredFilterSelect
                      key={filterConfig.key}
                      label={filterConfig.label}
                      value={filters[filterConfig.key]}
                      allLabel={filterConfig.allLabel}
                      placeholder={filterConfig.label}
                      options={filterConfig.options}
                      onValueChange={(value) => setFilters({ ...filters, [filterConfig.key]: value })}
                    />
                  )
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
          {activeFilters.length > 0 && (
            <ActiveFilters filters={activeFilters} onClearAll={handleClearAllFilters} />
          )}
        </CardContent>
      </Card>

      {/* Error Message */}
      {error && (
        <Card className="bg-destructive/10 border-destructive">
          <CardContent className="p-4">
            <p className="text-destructive text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Claims Feed */}
      {loading && claims.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
          <span className="text-muted-foreground">Loading threat feed...</span>
        </div>
      ) : error && claims.length === 0 ? (
        <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      ) : claims.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <p className="text-muted-foreground text-center">No claims found matching your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* View Toggle */}
          <div className="flex justify-end">
            <Button
              onClick={() => setViewMode(viewMode === "card" ? "table" : "card")}
              variant="outline"
              size="sm"
            >
              {viewMode === "card" ? (
                <>
                  <Table className="w-4 h-4 mr-2" />
                  Table View
                </>
              ) : (
                <>
                  <LayoutGrid className="w-4 h-4 mr-2" />
                  Card View
                </>
              )}
            </Button>
          </div>

          {viewMode === "card" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {claims.map((claim) => (
                <Card
                  key={claim.id}
                  className="hover:border-primary/50 transition-colors cursor-pointer"
                  onClick={() => setSelectedClaim(claim)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge className={getCategoryColor(claim.category)}>
                          {claim.category.toUpperCase()}
                        </Badge>
                        {claim.source && (
                          <Badge variant="outline" className="text-xs">
                            {claim.source.charAt(0).toUpperCase() + claim.source.slice(1)}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Screenshot: {claim.imageUuids && claim.imageUuids.length > 0 ? (
                          <span className="text-green-500">Available ({claim.imageUuids.length})</span>
                        ) : (
                          <span className="text-muted-foreground">Not Available</span>
                        )}
                      </span>
                    </div>
                    <CardTitle className="text-base font-semibold mb-2 line-clamp-2">
                      {claim.title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mb-2">By: {claim.threatActor}</p>
                    <p className="text-sm line-clamp-3 mb-3">{truncateText(claim.content, 120)}</p>
                    <div className="space-y-1 text-xs text-muted-foreground border-t border-border pt-3">
                      {(claim.victimRegion || claim.victimIndustry) && (
                        <div>
                          {[claim.victimRegion, claim.victimIndustry].filter(Boolean).join(" | ")}
                        </div>
                      )}
                      {claim.victimName && (
                        <div>
                          Victim: <span className="text-foreground">{claim.victimName}</span>
                        </div>
                      )}
                      <div className="text-muted-foreground">
                        {formatPublishedDateTable(claim.publishedDate)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      {canManageAdversaryClaims && selectedManualCount > 0 && (
                        <tr className="border-b border-border bg-muted/30">
                          <th colSpan={8} className="p-3">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-sm text-muted-foreground">
                                {selectedManualCount} claim(s) selected
                              </span>
                              <Button
                                variant="outline"
                                size="sm"
                                className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setShowBulkDeleteConfirm(true)
                                }}
                                disabled={saving}
                              >
                                <Trash2 className="w-3 h-3 mr-1" />
                                Delete Selected
                              </Button>
                            </div>
                          </th>
                        </tr>
                      )}
                      <tr className="border-b border-border">
                        {canManageAdversaryClaims && (
                          <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider w-12">
                            <Checkbox
                              checked={allManualSelected}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  selectAllManualClaims()
                                } else {
                                  deselectAll()
                                }
                              }}
                              disabled={manualClaimsCount === 0}
                            />
                          </th>
                        )}
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Title</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Category</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Threat Actor</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Victim</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Published</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Source</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claims.map((claim) => (
                        <tr
                          key={claim.id}
                          className="border-b border-border hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => setSelectedClaim(claim)}
                        >
                          {canManageAdversaryClaims && (
                            <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={selectedClaimIds.has(claim.id)}
                                onCheckedChange={() => toggleClaimSelection(claim.id, claim.isManual || false)}
                                disabled={!claim.isManual}
                              />
                            </td>
                          )}
                          <td className="py-3 px-4">
                            <div className="text-sm font-medium max-w-xs truncate" title={claim.title}>
                              {claim.title}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge className={getCategoryColor(claim.category)}>
                              {claim.category.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm">{claim.threatActor}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm space-y-1">
                              <div className="max-w-xs truncate" title={claim.victimName || "N/A"}>
                                {claim.victimName || <span className="text-muted-foreground">N/A</span>}
                              </div>
                              {claim.victimDomain && (
                                <div className="text-xs text-muted-foreground max-w-xs truncate" title={claim.victimDomain}>
                                  {claim.victimDomain}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs text-muted-foreground">
                              {formatPublishedDateTable(claim.publishedDate)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {claim.source && (
                              <Badge variant="outline" className="text-xs">
                                {claim.source.charAt(0).toUpperCase() + claim.source.slice(1)}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                              {canManageAdversaryClaims && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0"
                                    onClick={() => handleEditClick(claim)}
                                    disabled={!claim.isManual}
                                    title="Edit Claim"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                    onClick={() => handleDeleteClick(claim)}
                                    disabled={!claim.isManual}
                                    title="Delete Claim"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => handleAIReport(claim)}
                                disabled={generatingReport}
                                title="Generate AI Report"
                              >
                                <Sparkles className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Show</span>
              <Select
                value={itemsPerPage.toString()}
                onValueChange={(value) => setItemsPerPage(parseInt(value))}
              >
                <SelectTrigger className="w-20 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6</SelectItem>
                  <SelectItem value="12">12</SelectItem>
                  <SelectItem value="24">24</SelectItem>
                  <SelectItem value="48">48</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">claims per page</span>
            </div>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalResults={total}
              itemsPerPage={itemsPerPage}
              onPageChange={setPage}
              loading={loading}
              itemLabel="Claims"
            />
          </div>
        </>
      )}

      {/* Claim Detail Modal */}
      {selectedClaim && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedClaim(null)}
        >
          <Card
            className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex-1">
                <div className="mb-2">
                  <Badge className={getCategoryColor(selectedClaim.category)}>
                    {selectedClaim.category.toUpperCase()}
                  </Badge>
                </div>
                <CardTitle className="text-xl font-bold mb-2">
                  {selectedClaim.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">By: {selectedClaim.threatActor}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Published: {formatPublishedDate(selectedClaim.publishedDate)}
                </p>
                {selectedClaim.source && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Source: <span className="text-foreground">{selectedClaim.source.charAt(0).toUpperCase() + selectedClaim.source.slice(1)}</span>
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedClaim(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {selectedClaim.content && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM CONTENT</h3>
                  <p className="text-sm whitespace-pre-wrap">{selectedClaim.content}</p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-medium mb-2">VICTIM INFORMATION</h3>
                <div className="space-y-3 text-sm">
                  {selectedClaim.victimRegion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">REGION</div>
                      <div>{selectedClaim.victimRegion}</div>
                    </div>
                  )}
                  {selectedClaim.victimIndustry && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">INDUSTRY</div>
                      <div>{selectedClaim.victimIndustry}</div>
                    </div>
                  )}
                  {selectedClaim.country && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">COUNTRY</div>
                      <div>{selectedClaim.country}</div>
                    </div>
                  )}
                  {selectedClaim.subregion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">SUBREGION</div>
                      <div>{selectedClaim.subregion}</div>
                    </div>
                  )}
                  {selectedClaim.victimName && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM NAME</div>
                      <div>{selectedClaim.victimName}</div>
                    </div>
                  )}
                  {selectedClaim.victimDomain && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM DOMAIN</div>
                      <div>{selectedClaim.victimDomain}</div>
                    </div>
                  )}
                </div>
              </div>

              {selectedClaim.claimUrl && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM URL</h3>
                  <a
                    href={selectedClaim.claimUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline break-all"
                  >
                    {selectedClaim.claimUrl}
                  </a>
                </div>
              )}

              {selectedClaim.tags && selectedClaim.tags.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium mb-2">TAGS</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedClaim.tags.map((tag, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedClaim.imageUuids && selectedClaim.imageUuids.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium">SCREENSHOT</h3>
                    {selectedClaimImages.length === 0 && !loadingImages && !imageLoadError && (
                      <Button
                        onClick={handleLoadScreenshots}
                        className="text-xs"
                        size="sm"
                      >
                        Load Screenshot
                    </Button>
                    )}
                  </div>

                  {loadingImages ? (
                    <div className="w-full h-96 flex items-center justify-center bg-muted rounded-lg">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                  ) : imageLoadError ? (
                    <div className="w-full h-48 flex flex-col items-center justify-center bg-muted rounded-lg space-y-2">
                      <p className="text-sm text-destructive">{imageLoadError}</p>
                      {selectedClaimImages.length > 0 && (
                        <p className="text-xs text-muted-foreground">Partial images loaded below</p>
                      )}
                    </div>
                  ) : selectedClaimImages.length > 0 ? (
                    <div className="space-y-4">
                      {selectedClaimImages.map((imageData, index) => (
                        <div
                          key={index}
                          className="w-full h-96 relative rounded-lg overflow-hidden bg-muted cursor-zoom-in"
                          onClick={() => {
                            setZoomedImage(imageData)
                            setZoomLevel(1)
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imageData}
                            alt={`${selectedClaim.title} - Screenshot ${index + 1}`}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-full h-48 flex items-center justify-center bg-muted rounded-lg">
                      <p className="text-sm text-muted-foreground">Click &quot;Load Screenshot&quot; to view images</p>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t border-border">
                {canManageAdversaryClaims && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => handleEditClick(selectedClaim)}
                      disabled={!selectedClaim.isManual || saving}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Claim
                    </Button>
                    <Button
                      variant="outline"
                      className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDeleteClick(selectedClaim)}
                      disabled={!selectedClaim.isManual || saving}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Claim
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    if (selectedClaim) {
                      handleAIReport(selectedClaim)
                    }
                  }}
                  disabled={generatingReport}
                >
                  {generatingReport ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      AI Report
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60]"
          onClick={() => {
            setZoomedImage(null)
            setZoomLevel(1)
          }}
        >
          <div
            className="relative w-full h-full flex items-center justify-center p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
                disabled={zoomLevel <= 0.5}
              >
                -
              </Button>
              <span className="text-white text-sm px-2">{Math.round(zoomLevel * 100)}%</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
                disabled={zoomLevel >= 3}
              >
                +
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setZoomedImage(null)
                  setZoomLevel(1)
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div
              className="relative max-w-full max-h-full overflow-auto"
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: "center" }}
              onWheel={(e) => {
                e.preventDefault()
                const delta = e.deltaY > 0 ? -0.1 : 0.1
                setZoomLevel((prev) => Math.max(0.5, Math.min(3, prev + delta)))
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomedImage}
                alt="Zoomed screenshot"
                className="max-w-none"
                style={{ maxHeight: "90vh" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {canManageAdversaryClaims && showDeleteConfirm && claimToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Delete Claim</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete the claim &quot;{claimToDelete.title}&quot;? This action cannot be undone.
              </p>
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowDeleteConfirm(false)
                    setClaimToDelete(null)
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  onClick={confirmDelete}
                  disabled={saving}
                >
                  {saving ? "Deleting..." : "Delete"}
                </Button>
              </div>
        </CardContent>
      </Card>
        </div>
      )}

      {canManageAdversaryClaims && showNewClaimModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>New Claim</CardTitle>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowNewClaimModal(false)
                  resetNewClaimForm()
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Claim Type *</label>
                <Select
                  value={newClaimForm.claimType}
                  onValueChange={(value) => setNewClaimForm({
                    ...newClaimForm,
                    claimType: value,
                    id: value === "api" ? newClaimForm.id : "",
                    source: value === "api" ? newClaimForm.source : "",
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select claim type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual Claim</SelectItem>
                    <SelectItem value="api">API Claim</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {newClaimForm.claimType === "api" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Falcon Claim ID *</label>
                    <Input
                      value={newClaimForm.id}
                      onChange={(e) => setNewClaimForm({ ...newClaimForm, id: e.target.value.toUpperCase() })}
                      placeholder="POST-C88057428795A763"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Paste the Falcon claim ID exactly as shown in FalconFeeds.
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">Source *</label>
                    <Select
                      value={newClaimForm.source}
                      onValueChange={(value) => setNewClaimForm({ ...newClaimForm, source: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openweb">Openweb</SelectItem>
                        <SelectItem value="tor">Tor</SelectItem>
                        <SelectItem value="telegram">Telegram</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm font-medium mb-2 block">Title *</label>
                <Input
                  value={newClaimForm.title}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, title: e.target.value })}
                  placeholder="Enter claim title"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Category *</label>
                <Select
                  value={newClaimForm.category}
                  onValueChange={(value) => setNewClaimForm({ ...newClaimForm, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CLAIM_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Threat Actor Name *</label>
                <Input
                  value={newClaimForm.threatActor}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, threatActor: e.target.value })}
                  placeholder="Enter threat actor name"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Description / Content *</label>
                <textarea
                  value={newClaimForm.content}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, content: e.target.value })}
                  placeholder="Enter claim description"
                  rows={6}
                  className={cn(
                    "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
                    "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    "disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Region</label>
                  <Input
                    value={newClaimForm.victimRegion}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, victimRegion: e.target.value })}
                    placeholder="e.g., United States"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Industry</label>
                  <Input
                    value={newClaimForm.victimIndustry}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, victimIndustry: e.target.value })}
                    placeholder="e.g., Healthcare"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Name</label>
                  <Input
                    value={newClaimForm.victimName}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, victimName: e.target.value })}
                    placeholder="Organization name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Domain</label>
                  <Input
                    value={newClaimForm.victimDomain}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, victimDomain: e.target.value })}
                    placeholder="example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Country</label>
                  <Input
                    value={newClaimForm.country}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, country: e.target.value })}
                    placeholder="e.g., United States"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Subregion</label>
                  <Input
                    value={newClaimForm.subregion}
                    onChange={(e) => setNewClaimForm({ ...newClaimForm, subregion: e.target.value })}
                    placeholder="e.g., Northern America"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Claim URL</label>
                <Input
                  value={newClaimForm.claimUrl}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, claimUrl: e.target.value })}
                  placeholder="https://example.com/claim"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Published Date *</label>
                <Input
                  type="datetime-local"
                  value={newClaimForm.publishedDate}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, publishedDate: e.target.value })}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Screenshot Upload (Multiple images supported)</label>
                <Input type="file" accept="image/*" multiple onChange={handleImageUpload} />
                {imagePreviews.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {imagePreviews.map((preview, index) => (
                      <div key={`${preview}-${index}`} className="relative w-full h-48 rounded-lg overflow-hidden bg-muted group">
                        <Image
                          src={preview}
                          alt={`Preview ${index + 1}`}
                          fill
                          className="object-contain"
                          unoptimized
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(index)}
                          className="absolute top-2 right-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-4 border-t border-border">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowNewClaimModal(false)
                    resetNewClaimForm()
                  }}
                >
                  Cancel
                </Button>
                <Button className="flex-1" onClick={handleCreateClaim} disabled={saving}>
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canManageAdversaryClaims && showEditModal && editingClaim && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Edit Claim</CardTitle>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowEditModal(false)
                  setEditingClaim(null)
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Title *</label>
                <Input
                  value={editingClaim.title}
                  onChange={(e) => setEditingClaim({ ...editingClaim, title: e.target.value })}
                  placeholder="Enter claim title"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Category *</label>
                <Select
                  value={editingClaim.category}
                  onValueChange={(value) => setEditingClaim({ ...editingClaim, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CLAIM_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Threat Actor Name *</label>
                <Input
                  value={editingClaim.threatActor}
                  onChange={(e) => setEditingClaim({ ...editingClaim, threatActor: e.target.value })}
                  placeholder="Enter threat actor name"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Description / Content *</label>
                <textarea
                  value={editingClaim.content}
                  onChange={(e) => setEditingClaim({ ...editingClaim, content: e.target.value })}
                  placeholder="Enter claim description"
                  rows={6}
                  className={cn(
                    "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
                    "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    "disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Region</label>
                  <Input
                    value={editingClaim.victimRegion || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, victimRegion: e.target.value })}
                    placeholder="e.g., United States"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Industry</label>
                  <Input
                    value={editingClaim.victimIndustry || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, victimIndustry: e.target.value })}
                    placeholder="e.g., Healthcare"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Name</label>
                  <Input
                    value={editingClaim.victimName || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, victimName: e.target.value })}
                    placeholder="Organization name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Victim Domain</label>
                  <Input
                    value={editingClaim.victimDomain || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, victimDomain: e.target.value })}
                    placeholder="example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Country</label>
                  <Input
                    value={editingClaim.country || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, country: e.target.value })}
                    placeholder="e.g., United States"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Subregion</label>
                  <Input
                    value={editingClaim.subregion || ""}
                    onChange={(e) => setEditingClaim({ ...editingClaim, subregion: e.target.value })}
                    placeholder="e.g., Northern America"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Claim URL</label>
                <Input
                  value={editingClaim.claimUrl || ""}
                  onChange={(e) => setEditingClaim({ ...editingClaim, claimUrl: e.target.value })}
                  placeholder="https://example.com/claim"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Published Date *</label>
                <Input
                  type="datetime-local"
                  value={(() => {
                    try {
                      if (editingClaim.publishedDate) {
                        const date = new Date(editingClaim.publishedDate)
                        if (!Number.isNaN(date.getTime())) {
                          return date.toISOString().slice(0, 16)
                        }
                      }
                      return new Date().toISOString().slice(0, 16)
                    } catch {
                      return new Date().toISOString().slice(0, 16)
                    }
                  })()}
                  onChange={(e) => {
                    try {
                      const dateValue = new Date(e.target.value)
                      if (!Number.isNaN(dateValue.getTime())) {
                        setEditingClaim({
                          ...editingClaim,
                          publishedDate: dateValue.toISOString(),
                        })
                      }
                    } catch {
                      // ignore invalid date
                    }
                  }}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Screenshots</label>

                {editingExistingImages.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-xs text-muted-foreground mb-2">Existing Images:</p>
                    {editingExistingImages.map((img, index) => (
                      <div key={img.uuid} className="relative w-full h-48 rounded-lg overflow-hidden bg-muted group">
                        <Image
                          src={img.data}
                          alt={`Existing ${index + 1}`}
                          fill
                          className="object-contain"
                          unoptimized
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveEditImage(index, true, img.uuid)}
                          className="absolute top-2 right-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <p className="text-xs text-muted-foreground mb-2">Add New Images:</p>
                  <Input type="file" accept="image/*" multiple onChange={handleEditImageUpload} />
                  {editingImagePreviews.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {editingImagePreviews.map((preview, index) => (
                        <div key={`${preview}-${index}`} className="relative w-full h-48 rounded-lg overflow-hidden bg-muted group">
                          <Image
                            src={preview}
                            alt={`New Preview ${index + 1}`}
                            fill
                            className="object-contain"
                            unoptimized
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveEditImage(index, false)}
                            className="absolute top-2 right-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t border-border">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowEditModal(false)
                    setEditingClaim(null)
                  }}
                >
                  Cancel
                </Button>
                <Button className="flex-1" onClick={handleSaveEdit} disabled={saving}>
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canManageAdversaryClaims && showBulkDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Delete Selected Claims</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete {selectedManualCount} selected claim(s)? This action cannot be undone.
              </p>
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowBulkDeleteConfirm(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  onClick={handleBulkDelete}
                  disabled={saving}
                >
                  {saving ? "Deleting..." : `Delete ${selectedManualCount} Claim(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canManageAdversaryClaims && showDeleteSuccess && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Deletion Complete</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {deletedClaimName.includes("claim(s)")
                  ? `${deletedClaimName} have been successfully deleted.`
                  : `The claim "${deletedClaimName}" has been successfully deleted.`}
              </p>
              <div className="flex gap-2 pt-4">
                <Button
                  className="flex-1"
                  onClick={() => {
                    setShowDeleteSuccess(false)
                    setDeletedClaimName("")
                  }}
                >
                  OK
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {canManageAdversaryClaims && showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Import Claims</CardTitle>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowImportModal(false)
                  setImportFile(null)
                  setImportResults(null)
                  setImportError(null)
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {!importResults ? (
                <>
                  <div>
                    <label className="text-sm font-medium mb-2 block">Select Excel or CSV File</label>
                    <div className="flex flex-col gap-3">
                      <Input
                        type="file"
                        accept=".xlsx,.csv,.xls"
                        onChange={handleFileSelect}
                        disabled={importing}
                      />
                      {importFile && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <FileSpreadsheet className="w-4 h-4" />
                          <span className="text-foreground">{importFile.name}</span>
                          <span>({(importFile.size / 1024).toFixed(2)} KB)</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Supported formats: .xlsx, .csv, .xls (Max 5MB)
                    </p>
                  </div>

                  {importError && (
                    <Card className="bg-destructive/10 border-destructive">
                      <CardContent className="p-4">
                        <p className="text-destructive text-sm">{importError}</p>
                      </CardContent>
                    </Card>
                  )}

                  <div className="flex gap-2 pt-4 border-t border-border">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowImportModal(false)
                        setImportFile(null)
                        setImportError(null)
                      }}
                      disabled={importing}
                    >
                      Cancel
                    </Button>
                    <Button className="flex-1" onClick={handleImportClaims} disabled={!importFile || importing}>
                      {importing ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Importing...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4 mr-2" />
                          Import
                        </>
                      )}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg border border-border bg-muted/30 p-4">
                    <h3 className="text-sm font-medium mb-3">Import Results</h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Total Rows</div>
                        <div className="text-lg font-bold">{importResults.total}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Successfully Created</div>
                        <div className="text-lg font-bold text-green-600">{importResults.created}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Failed</div>
                        <div className="text-lg font-bold text-destructive">{importResults.failed}</div>
                      </div>
                    </div>
                  </div>

                  {importResults.errors.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium mb-3">Error Details</h3>
                      <div className="rounded-lg border border-border bg-muted/30 p-4 max-h-64 overflow-y-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left text-muted-foreground py-2 px-2">Row</th>
                              <th className="text-left text-muted-foreground py-2 px-2">Error</th>
                            </tr>
                          </thead>
                          <tbody>
                            {importResults.errors.map((item, index) => (
                              <tr key={`${item.row}-${index}`} className="border-b border-border/50 last:border-b-0">
                                <td className="py-2 px-2 align-top">{item.row}</td>
                                <td className="py-2 px-2 text-destructive">{item.error}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-4 border-t border-border">
                    <Button
                      className="flex-1"
                      onClick={() => {
                        setShowImportModal(false)
                        setImportFile(null)
                        setImportResults(null)
                        setImportError(null)
                      }}
                    >
                      Done
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* AI Report Modal */}
      {showAIReport && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[70]"
          onClick={() => {
            setShowAIReport(false)
            setAiReportData(null)
            setReportError(null)
          }}
        >
          <Card
            className="bg-card border-border w-full max-w-5xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between border-b border-border">
              <div className="flex-1">
                <div className="flex flex-col items-center mb-4">
                  <h2 className="text-xl font-bold tracking-wider">THREAT INTELLIGENCE REPORT</h2>
                  {aiReportData && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Generated: {formatPublishedDate(aiReportData.generatedAt)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowAIReport(false)
                  setAiReportData(null)
                  setReportError(null)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {generatingReport ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Generating AI Report...</p>
                  <p className="text-xs text-muted-foreground mt-2">This may take a few moments</p>
                </div>
              ) : reportError ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{reportError}</p>
                  <Button
                    variant="outline"
                    className="mt-4 border-destructive text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setReportError(null)
                      if (selectedClaim) {
                        handleAIReport(selectedClaim)
                      }
                    }}
                  >
                    Try Again
                  </Button>
                </div>
              ) : aiReportData ? (
                <>
                  {/* Claim Overview Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📋</span> CLAIM OVERVIEW
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Title:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Category:</span>
                        <Badge className={getCategoryColor(aiReportData.claim.category)}>
                          {aiReportData.claim.category.toUpperCase()}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Threat Actor:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.threatActor}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Published:</span>
                        <p className="text-sm mt-1">{formatPublishedDate(aiReportData.claim.publishedDate)}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Source:</span>
                        <p className="text-sm mt-1">
                          {aiReportData.claim.source ? aiReportData.claim.source.charAt(0).toUpperCase() + aiReportData.claim.source.slice(1) : "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Victim Information Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>🎯</span> VICTIM INFORMATION
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Name:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimName || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Domain:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimDomain || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Industry:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimIndustry || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Region:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimRegion || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Country:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.country || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      {aiReportData.claim.subregion && (
                        <div>
                          <span className="text-xs font-semibold text-muted-foreground tracking-wider">Subregion:</span>
                          <p className="text-sm mt-1">{aiReportData.claim.subregion}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Claim Content Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📄</span> CLAIM CONTENT
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="text-sm whitespace-pre-wrap">{aiReportData.claim.content}</p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-border my-6"></div>

                  {/* AI-Powered Analysis Section */}
                  <div>
                    <h3 className="text-lg font-bold tracking-wider mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      AI-POWERED ANALYSIS
                    </h3>

                    {(() => {
                      const parsed = parseAIReport(aiReportData.report)
                      
                      return (
                        <div className="space-y-6">
                          {/* 1. Executive Summary */}
                          {parsed.executiveSummary ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📊</span> EXECUTIVE SUMMARY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.executiveSummary) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 2. Claim Details */}
                          {parsed.claimDetails ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📋</span> CLAIM DETAILS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.claimDetails) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 3. Victim Information */}
                          {parsed.victimInformation ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🎯</span> VICTIM INFORMATION
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.victimInformation) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 4. Attack Type and Technical Highlights */}
                          {parsed.attackTypeAndTechnicalHighlights ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>⚙️</span> ATTACK TYPE AND TECHNICAL HIGHLIGHTS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.attackTypeAndTechnicalHighlights) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 5. Assessment */}
                          {parsed.assessment ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🔍</span> ASSESSMENT
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.assessment) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 6. Visibility */}
                          {parsed.visibility ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>👁️</span> VISIBILITY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.visibility) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 7. Notes and Limitations */}
                          {parsed.notesAndLimitations ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📝</span> NOTES AND LIMITATIONS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.notesAndLimitations) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* Fallback: If parsing fails, show raw report */}
                          {!parsed.executiveSummary && !parsed.claimDetails && !parsed.victimInformation && !parsed.attackTypeAndTechnicalHighlights && !parsed.assessment && !parsed.visibility && !parsed.notesAndLimitations && (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3">AI ANALYSIS</h4>
                              <div className="bg-muted/50 rounded-lg p-4">
                                <p className="text-sm whitespace-pre-wrap leading-relaxed">{aiReportData.report}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
    </CubeIntelEditorialGuard>
  )
}
