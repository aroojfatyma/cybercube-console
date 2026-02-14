"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Search,
  Loader2,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  Eye,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/utils"
import SigmaRulePanel, { type SigmaRule } from "./SigmaRulePanel"
import YaraRulePanel, { type YaraRule } from "./YaraRulePanel"

const getLevelColor = (level: string): string => {
  const upperLevel = level.toUpperCase()
  switch (upperLevel) {
    case "CRITICAL":
      return "bg-red-600 text-white"
    case "HIGH":
      return "bg-orange-600 text-white"
    case "MEDIUM":
      return "bg-yellow-600 text-black"
    case "LOW":
      return "bg-green-600 text-white"
    case "INFORMATIONAL":
      return "bg-muted text-muted-foreground"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const getCategoryColor = (category: string): string => {
  const upperCategory = category.toUpperCase()
  switch (upperCategory) {
    case "MALWARE":
      return "bg-red-500 text-white"
    case "TROJAN":
      return "bg-orange-500 text-white"
    case "RANSOMWARE":
      return "bg-purple-500 text-white"
    case "EXPLOIT":
      return "bg-yellow-500 text-black"
    case "APT":
      return "bg-cyan-500 text-white"
    case "CVE":
      return "bg-pink-500 text-white"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const formatDate = (dateString: string): string => {
  if (!dateString || dateString.trim() === "" || dateString.toUpperCase() === "N/A") return "N/A"
  try {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return "N/A"
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return "N/A"
  }
}

const itemsPerPage = 15

export default function RulesLabDashboard() {
  const [activeTab, setActiveTab] = useState<"sigma" | "yara">("sigma")

  const [currentSigmaRules, setCurrentSigmaRules] = useState<SigmaRule[]>([])
  const [sigmaTotalResults, setSigmaTotalResults] = useState(0)
  const [sigmaTotalPages, setSigmaTotalPages] = useState(0)
  const [sigmaLoading, setSigmaLoading] = useState(false)
  const [sigmaError, setSigmaError] = useState<string | null>(null)
  const [selectedSigmaRule, setSelectedSigmaRule] = useState<SigmaRule | null>(null)
  const [sigmaFilters, setSigmaFilters] = useState({ logsource: "all", level: "all", keyword: "" })
  const [sigmaCurrentPage, setSigmaCurrentPage] = useState(1)
  const [sigmaPageInput, setSigmaPageInput] = useState("")
  const [sigmaSort, setSigmaSort] = useState<{ field: string; direction: "asc" | "desc" }>({
    field: "date_added",
    direction: "desc",
  })
  const [sigmaFilterOptions, setSigmaFilterOptions] = useState<{
    logsources: string[]
    levels: string[]
  }>({ logsources: [], levels: [] })

  const [currentYaraRules, setCurrentYaraRules] = useState<YaraRule[]>([])
  const [yaraTotalResults, setYaraTotalResults] = useState(0)
  const [yaraTotalPages, setYaraTotalPages] = useState(0)
  const [yaraLoading, setYaraLoading] = useState(false)
  const [yaraError, setYaraError] = useState<string | null>(null)
  const [selectedYaraRule, setSelectedYaraRule] = useState<YaraRule | null>(null)
  const [yaraFilters, setYaraFilters] = useState({ category: "all", author: "all", keyword: "" })
  const [yaraCurrentPage, setYaraCurrentPage] = useState(1)
  const [yaraPageInput, setYaraPageInput] = useState("")
  const [yaraSort, setYaraSort] = useState<{ field: string; direction: "asc" | "desc" }>({
    field: "date_added",
    direction: "desc",
  })
  const [yaraFilterOptions, setYaraFilterOptions] = useState<{
    categories: string[]
    authors: string[]
  }>({ categories: [], authors: [] })

  const fetchSigmaRules = useCallback(async () => {
    setSigmaLoading(true)
    setSigmaError(null)
    try {
      const params = new URLSearchParams({
        page: sigmaCurrentPage.toString(),
        limit: itemsPerPage.toString(),
        sortField: sigmaSort.field,
        sortDirection: sigmaSort.direction,
      })
      if (sigmaFilters.logsource !== "all") params.append("logsource", sigmaFilters.logsource)
      if (sigmaFilters.level !== "all") params.append("level", sigmaFilters.level)
      if (sigmaFilters.keyword) params.append("keyword", sigmaFilters.keyword)
      if (sigmaFilterOptions.logsources.length === 0) params.append("includeFilterOptions", "true")

      const response = await fetchWithAuth(`/api/rules/sigma/list-tip?${params.toString()}`)
      if (!response.ok) throw new Error(`Failed to fetch Sigma rules: ${response.status}`)

      const data = await response.json()
      if (data.error) {
        setSigmaError(data.error)
        setCurrentSigmaRules([])
        setSigmaTotalResults(0)
        setSigmaTotalPages(0)
        return
      }
      if (data.filterOptions) {
        setSigmaFilterOptions({
          logsources: data.filterOptions.logsources || [],
          levels: data.filterOptions.levels || [],
        })
      }
      setCurrentSigmaRules(data.items || [])
      setSigmaTotalResults(data.totalResults || 0)
      setSigmaTotalPages(data.totalPages || 0)
    } catch (err) {
      setSigmaError(err instanceof Error ? err.message : "Failed to fetch Sigma rules")
      setCurrentSigmaRules([])
      setSigmaTotalResults(0)
      setSigmaTotalPages(0)
    } finally {
      setSigmaLoading(false)
    }
  }, [sigmaCurrentPage, sigmaFilters, sigmaSort, sigmaFilterOptions.logsources.length])

  const fetchYaraRules = useCallback(async () => {
    setYaraLoading(true)
    setYaraError(null)
    try {
      const params = new URLSearchParams({
        page: yaraCurrentPage.toString(),
        limit: itemsPerPage.toString(),
        sortField: yaraSort.field,
        sortDirection: yaraSort.direction,
      })
      if (yaraFilters.category !== "all") params.append("category", yaraFilters.category)
      if (yaraFilters.author !== "all") params.append("author", yaraFilters.author)
      if (yaraFilters.keyword) params.append("keyword", yaraFilters.keyword)
      if (yaraFilterOptions.categories.length === 0) params.append("includeFilterOptions", "true")

      const response = await fetchWithAuth(`/api/rules/yara/list-tip?${params.toString()}`)
      if (!response.ok) throw new Error(`Failed to fetch YARA rules: ${response.status}`)

      const data = await response.json()
      if (data.error) {
        setYaraError(data.error)
        setCurrentYaraRules([])
        setYaraTotalResults(0)
        setYaraTotalPages(0)
        return
      }
      if (data.filterOptions) {
        setYaraFilterOptions(data.filterOptions)
      }
      setCurrentYaraRules(data.items || [])
      setYaraTotalResults(data.totalResults || 0)
      setYaraTotalPages(data.totalPages || 0)
    } catch (err) {
      setYaraError(err instanceof Error ? err.message : "Failed to fetch YARA rules")
      setCurrentYaraRules([])
      setYaraTotalResults(0)
      setYaraTotalPages(0)
    } finally {
      setYaraLoading(false)
    }
  }, [yaraCurrentPage, yaraFilters, yaraSort, yaraFilterOptions.categories.length])

  useEffect(() => {
    if (activeTab === "sigma") fetchSigmaRules()
    else fetchYaraRules()
  }, [activeTab, fetchSigmaRules, fetchYaraRules])

  useEffect(() => {
    setSigmaCurrentPage(1)
  }, [sigmaFilters.logsource, sigmaFilters.level, sigmaFilters.keyword, sigmaSort.field, sigmaSort.direction])

  useEffect(() => {
    setYaraCurrentPage(1)
  }, [yaraFilters.category, yaraFilters.author, yaraFilters.keyword, yaraSort.field, yaraSort.direction])

  const handleSigmaDownload = async (rule: SigmaRule) => {
    try {
      const res = await fetchWithAuth(`/api/rules/sigma/${rule.id}/download`)
      if (!res.ok) return
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${rule.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.yml`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      // ignore
    }
  }

  const handleYaraDownload = async (rule: YaraRule) => {
    try {
      const res = await fetchWithAuth(`/api/rules/yara/${rule.id}/download`)
      if (!res.ok) return
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${rule.rule_name.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.yar`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      // ignore
    }
  }

  const handleSigmaSort = (field: string) => {
    setSigmaSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === "asc" ? "desc" : "asc",
    }))
  }

  const handleYaraSort = (field: string) => {
    setYaraSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === "asc" ? "desc" : "asc",
    }))
  }

  const getSortIcon = (field: string, currentSort: { field: string; direction: "asc" | "desc" }) => {
    if (currentSort.field !== field) return <ArrowUpDown className="w-3 h-3 ml-1 text-muted-foreground" />
    return currentSort.direction === "asc" ? (
      <ArrowUp className="w-3 h-3 ml-1 text-muted-foreground" />
    ) : (
      <ArrowDown className="w-3 h-3 ml-1 text-muted-foreground" />
    )
  }

  const uniqueLogsources = sigmaFilterOptions.logsources
  const uniqueLevels = sigmaFilterOptions.levels
  const uniqueCategories = yaraFilterOptions.categories
  const uniqueAuthors = yaraFilterOptions.authors

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-wider">RULES LAB</h1>
        <p className="text-sm text-muted-foreground">
          Searchable repository of Sigma and YARA detection rules for threat hunting and malware analysis.
        </p>
      </div>

      <div className="flex gap-2 border-b border-border">
        <button
          onClick={() => setActiveTab("sigma")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "sigma"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Sigma Rules
        </button>
        <button
          onClick={() => setActiveTab("yara")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "yara"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          YARA Rules
        </button>
      </div>

      {activeTab === "sigma" && (
        <>
          <Card className="border-border">
            <CardContent className="p-4 space-y-4">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search by title, description, author, or tags..."
                  value={sigmaFilters.keyword}
                  onChange={(e) => setSigmaFilters({ ...sigmaFilters, keyword: e.target.value })}
                  className="pl-10 w-full"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                <Select
                  value={sigmaFilters.logsource}
                  onValueChange={(value) => setSigmaFilters({ ...sigmaFilters, logsource: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Log Source" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]" position="popper" sideOffset={4}>
                    <SelectItem value="all">All Log Sources</SelectItem>
                    {uniqueLogsources.map((logsource) => (
                      <SelectItem key={logsource} value={logsource} className="break-words whitespace-normal">
                        {logsource}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={sigmaFilters.level}
                  onValueChange={(value) => setSigmaFilters({ ...sigmaFilters, level: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Level" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]" position="popper">
                    <SelectItem value="all">All Levels</SelectItem>
                    {uniqueLevels.map((level) => (
                      <SelectItem key={level} value={level}>
                        {level}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(sigmaFilters.logsource !== "all" || sigmaFilters.level !== "all" || sigmaFilters.keyword) && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  {sigmaFilters.logsource !== "all" && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Log Source: <span className="font-medium text-foreground">{sigmaFilters.logsource}</span>
                      </span>
                      <button
                        onClick={() => setSigmaFilters({ ...sigmaFilters, logsource: "all" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {sigmaFilters.level !== "all" && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Level: <span className="font-medium text-foreground">{sigmaFilters.level}</span>
                      </span>
                      <button
                        onClick={() => setSigmaFilters({ ...sigmaFilters, level: "all" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {sigmaFilters.keyword && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Search: <span className="font-medium text-foreground">{sigmaFilters.keyword}</span>
                      </span>
                      <button
                        onClick={() => setSigmaFilters({ ...sigmaFilters, keyword: "" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <Button
                    onClick={() =>
                      setSigmaFilters({ logsource: "all", level: "all", keyword: "" })
                    }
                    variant="outline"
                    size="sm"
                    className="text-xs h-7 px-3"
                  >
                    Clear All
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground tracking-wider">
                SIGMA RULES DATABASE
              </CardTitle>
            </CardHeader>
            <CardContent>
              {sigmaLoading && currentSigmaRules.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                  <span className="text-muted-foreground">Loading Sigma rules...</span>
                </div>
              ) : sigmaError && currentSigmaRules.length === 0 ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{sigmaError}</p>
                </div>
              ) : currentSigmaRules.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No Sigma rules found matching your filters.</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border">
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[28%] cursor-pointer hover:text-foreground"
                            onClick={() => handleSigmaSort("title")}
                          >
                            <div className="flex items-center">
                              Rule Name
                              {getSortIcon("title", sigmaSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[18%] cursor-pointer hover:text-foreground"
                            onClick={() => handleSigmaSort("logsource")}
                          >
                            <div className="flex items-center">
                              Log Source
                              {getSortIcon("logsource", sigmaSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[10%] cursor-pointer hover:text-foreground"
                            onClick={() => handleSigmaSort("level")}
                          >
                            <div className="flex items-center">
                              Level
                              {getSortIcon("level", sigmaSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[15%] cursor-pointer hover:text-foreground"
                            onClick={() => handleSigmaSort("author")}
                          >
                            <div className="flex items-center">
                              Author
                              {getSortIcon("author", sigmaSort)}
                            </div>
                          </th>
                          <th className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[15%]">
                            Tags
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[10%] cursor-pointer hover:text-foreground"
                            onClick={() => handleSigmaSort("date_added")}
                          >
                            <div className="flex items-center">
                              Date Added
                              {getSortIcon("date_added", sigmaSort)}
                            </div>
                          </th>
                          <th className="text-center p-3 text-xs font-medium text-muted-foreground tracking-wider w-[8%]">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentSigmaRules.map((rule) => (
                          <tr
                            key={rule.id}
                            className="border-b border-border hover:bg-muted/50 transition-colors"
                          >
                            <td className="py-3 px-4 w-[28%]">
                              <span className="text-sm font-semibold text-foreground">{rule.title}</span>
                            </td>
                            <td className="py-3 px-4 w-[18%] text-sm text-muted-foreground">
                              {rule.logsource}
                            </td>
                            <td className="py-3 px-4 w-[10%]">
                              <Badge className={getLevelColor(rule.level)}>{rule.level}</Badge>
                            </td>
                            <td className="py-3 px-4 w-[15%] text-sm text-muted-foreground">
                              {rule.author}
                            </td>
                            <td className="py-3 px-4 w-[15%]">
                              <div className="flex flex-wrap gap-1">
                                {rule.tags.slice(0, 2).map((tag, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                                {rule.tags.length > 2 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{rule.tags.length - 2}
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 w-[10%] text-sm text-muted-foreground">
                              {formatDate(rule.date_added)}
                            </td>
                            <td className="py-3 px-4 w-[8%]">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  onClick={() => setSelectedSigmaRule(rule)}
                                  variant="ghost"
                                  size="sm"
                                  title="View Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  onClick={() => handleSigmaDownload(rule)}
                                  variant="ghost"
                                  size="sm"
                                  title="Download"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {sigmaTotalPages > 1 && (
                    <div className="mt-4 flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        Showing {(sigmaCurrentPage - 1) * itemsPerPage + 1}-
                        {Math.min(sigmaCurrentPage * itemsPerPage, sigmaTotalResults)} of{" "}
                        {sigmaTotalResults.toLocaleString()} rules
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => {
                            setSigmaCurrentPage((p) => Math.max(1, p - 1))
                            setSigmaPageInput("")
                          }}
                          disabled={sigmaCurrentPage === 1 || sigmaLoading}
                          variant="outline"
                        >
                          Previous
                        </Button>
                        <div className="flex items-center gap-2 px-4">
                          <span className="text-sm text-muted-foreground">Page</span>
                          <Input
                            type="number"
                            min={1}
                            max={sigmaTotalPages}
                            value={sigmaPageInput !== "" ? sigmaPageInput : sigmaCurrentPage}
                            onChange={(e) => setSigmaPageInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const pageNum = parseInt(
                                  sigmaPageInput || String(sigmaCurrentPage),
                                  10
                                )
                                if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= sigmaTotalPages) {
                                  setSigmaCurrentPage(pageNum)
                                  setSigmaPageInput("")
                                } else setSigmaPageInput("")
                              }
                            }}
                            onBlur={() => setSigmaPageInput("")}
                            disabled={sigmaLoading}
                            className="w-16 h-8 text-center text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-sm text-muted-foreground">of {sigmaTotalPages}</span>
                        </div>
                        <Button
                          onClick={() => {
                            setSigmaCurrentPage((p) => Math.min(sigmaTotalPages, p + 1))
                            setSigmaPageInput("")
                          }}
                          disabled={sigmaCurrentPage === sigmaTotalPages || sigmaLoading}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {activeTab === "yara" && (
        <>
          <Card className="border-border">
            <CardContent className="p-4 space-y-4">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search by rule name, description, or author..."
                  value={yaraFilters.keyword}
                  onChange={(e) => setYaraFilters({ ...yaraFilters, keyword: e.target.value })}
                  className="pl-10 w-full"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                <Select
                  value={yaraFilters.category}
                  onValueChange={(value) => setYaraFilters({ ...yaraFilters, category: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]" position="popper">
                    <SelectItem value="all">All Categories</SelectItem>
                    {uniqueCategories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={yaraFilters.author}
                  onValueChange={(value) => setYaraFilters({ ...yaraFilters, author: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Author" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]" position="popper">
                    <SelectItem value="all">All Authors</SelectItem>
                    {uniqueAuthors.map((author) => (
                      <SelectItem key={author} value={author}>
                        {author}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(yaraFilters.category !== "all" || yaraFilters.author !== "all" || yaraFilters.keyword) && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  {yaraFilters.category !== "all" && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Category: <span className="font-medium text-foreground">{yaraFilters.category}</span>
                      </span>
                      <button
                        onClick={() => setYaraFilters({ ...yaraFilters, category: "all" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {yaraFilters.author !== "all" && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Author: <span className="font-medium text-foreground">{yaraFilters.author}</span>
                      </span>
                      <button
                        onClick={() => setYaraFilters({ ...yaraFilters, author: "all" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {yaraFilters.keyword && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md">
                      <span className="text-xs text-muted-foreground">
                        Search: <span className="font-medium text-foreground">{yaraFilters.keyword}</span>
                      </span>
                      <button
                        onClick={() => setYaraFilters({ ...yaraFilters, keyword: "" })}
                        className="hover:bg-primary/30 rounded p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <Button
                    onClick={() =>
                      setYaraFilters({ category: "all", author: "all", keyword: "" })
                    }
                    variant="outline"
                    size="sm"
                    className="text-xs h-7 px-3"
                  >
                    Clear All
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground tracking-wider">
                YARA RULES DATABASE
              </CardTitle>
            </CardHeader>
            <CardContent>
              {yaraLoading && currentYaraRules.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                  <span className="text-muted-foreground">Loading YARA rules...</span>
                </div>
              ) : yaraError && currentYaraRules.length === 0 ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{yaraError}</p>
                </div>
              ) : currentYaraRules.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No YARA rules found matching your filters.</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border">
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[32%] cursor-pointer hover:text-foreground"
                            onClick={() => handleYaraSort("rule_name")}
                          >
                            <div className="flex items-center">
                              Rule Name
                              {getSortIcon("rule_name", yaraSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[12%] cursor-pointer hover:text-foreground"
                            onClick={() => handleYaraSort("category")}
                          >
                            <div className="flex items-center">
                              Category
                              {getSortIcon("category", yaraSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[22%] cursor-pointer hover:text-foreground"
                            onClick={() => handleYaraSort("author")}
                          >
                            <div className="flex items-center">
                              Author
                              {getSortIcon("author", yaraSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[12%] cursor-pointer hover:text-foreground"
                            onClick={() => handleYaraSort("strings")}
                          >
                            <div className="flex items-center">
                              Strings
                              {getSortIcon("strings", yaraSort)}
                            </div>
                          </th>
                          <th
                            className="text-left p-3 text-xs font-medium text-muted-foreground tracking-wider w-[14%] cursor-pointer hover:text-foreground"
                            onClick={() => handleYaraSort("date_added")}
                          >
                            <div className="flex items-center">
                              Date Added
                              {getSortIcon("date_added", yaraSort)}
                            </div>
                          </th>
                          <th className="text-center p-3 text-xs font-medium text-muted-foreground tracking-wider w-[8%]">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentYaraRules.map((rule) => (
                          <tr
                            key={rule.id}
                            className="border-b border-border hover:bg-muted/50 transition-colors"
                          >
                            <td className="py-3 px-4 w-[32%]">
                              <span className="text-sm font-semibold text-foreground font-mono">
                                {rule.rule_name}
                              </span>
                            </td>
                            <td className="py-3 px-4 w-[12%]">
                              <Badge className={getCategoryColor(rule.category)}>
                                {rule.category}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 w-[22%] text-sm text-muted-foreground">
                              {rule.author}
                            </td>
                            <td className="py-3 px-4 w-[12%] text-sm text-muted-foreground">
                              {rule.strings.length} strings
                            </td>
                            <td className="py-3 px-4 w-[14%] text-sm text-muted-foreground">
                              {formatDate(rule.date_added)}
                            </td>
                            <td className="py-3 px-4 w-[10%]">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  onClick={() => setSelectedYaraRule(rule)}
                                  variant="ghost"
                                  size="sm"
                                  title="View Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  onClick={() => handleYaraDownload(rule)}
                                  variant="ghost"
                                  size="sm"
                                  title="Download"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {yaraTotalPages > 1 && (
                    <div className="mt-4 flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        Showing {(yaraCurrentPage - 1) * itemsPerPage + 1}-
                        {Math.min(yaraCurrentPage * itemsPerPage, yaraTotalResults)} of{" "}
                        {yaraTotalResults.toLocaleString()} rules
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => {
                            setYaraCurrentPage((p) => Math.max(1, p - 1))
                            setYaraPageInput("")
                          }}
                          disabled={yaraCurrentPage === 1 || yaraLoading}
                          variant="outline"
                        >
                          Previous
                        </Button>
                        <div className="flex items-center gap-2 px-4">
                          <span className="text-sm text-muted-foreground">Page</span>
                          <Input
                            type="number"
                            min={1}
                            max={yaraTotalPages}
                            value={yaraPageInput !== "" ? yaraPageInput : yaraCurrentPage}
                            onChange={(e) => setYaraPageInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const pageNum = parseInt(
                                  yaraPageInput || String(yaraCurrentPage),
                                  10
                                )
                                if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= yaraTotalPages) {
                                  setYaraCurrentPage(pageNum)
                                  setYaraPageInput("")
                                } else setYaraPageInput("")
                              }
                            }}
                            onBlur={() => setYaraPageInput("")}
                            disabled={yaraLoading}
                            className="w-16 h-8 text-center text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <span className="text-sm text-muted-foreground">of {yaraTotalPages}</span>
                        </div>
                        <Button
                          onClick={() => {
                            setYaraCurrentPage((p) => Math.min(yaraTotalPages, p + 1))
                            setYaraPageInput("")
                          }}
                          disabled={yaraCurrentPage === yaraTotalPages || yaraLoading}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {selectedSigmaRule && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedSigmaRule(null)}
        >
          <SigmaRulePanel rule={selectedSigmaRule} onClose={() => setSelectedSigmaRule(null)} />
        </div>
      )}

      {selectedYaraRule && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedYaraRule(null)}
        >
          <YaraRulePanel rule={selectedYaraRule} onClose={() => setSelectedYaraRule(null)} />
        </div>
      )}
    </div>
  )
}
