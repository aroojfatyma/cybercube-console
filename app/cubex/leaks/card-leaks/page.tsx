"use client"

import { useEffect, useMemo, useState, useRef } from "react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { cn } from "@/lib/utils"
import { Copy, Download, Eye, EyeOff, FileJson, X, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react"

// Helper function to generate chart data from card records
const generateChartData = (records: typeof cardRecords) => {
  if (!records || records.length === 0) {
    return []
  }

  // Group cards by date
  const dateGroups: Record<string, { new: number; investigating: number; blocked: number; resolved: number; underReview: number }> = {}
  
  records.forEach((record) => {
    if (!record.date) return
    
    // Format date to "MMM DD" format
    const date = new Date(record.date)
    if (isNaN(date.getTime())) return
    
    const dateKey = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    
    if (!dateGroups[dateKey]) {
      dateGroups[dateKey] = { new: 0, investigating: 0, blocked: 0, resolved: 0, underReview: 0 }
    }
    
    // Count by status
    switch (record.status) {
      case "New":
        dateGroups[dateKey].new++
        break
      case "Investigating":
        dateGroups[dateKey].investigating++
        break
      case "Blocked":
        dateGroups[dateKey].blocked++
        break
      case "Resolved":
        dateGroups[dateKey].resolved++
        break
      case "Under Review":
        dateGroups[dateKey].underReview++
        break
    }
  })
  
  // Convert to array and sort by date
  const chartData = Object.entries(dateGroups)
    .map(([date, counts]) => ({
      date,
      ...counts,
    }))
    .sort((a, b) => {
      // Sort by date (parse back to Date for comparison)
      const dateA = new Date(a.date + " " + new Date().getFullYear())
      const dateB = new Date(b.date + " " + new Date().getFullYear())
      return dateA.getTime() - dateB.getTime()
    })
  
  // Limit to last 10 data points
  return chartData.slice(-10)
}

const cardRecords = [
  {
    id: "CL-2024-001",
    cardNumber: "4111111111111234",
    expiryDate: "09/27",
    cardType: "Visa",
    source: "Dark Web Market",
    country: "US",
    date: "2024-01-15",
    status: "New",
  },
  {
    id: "CL-2024-002",
    cardNumber: "5555555555555678",
    expiryDate: "02/28",
    cardType: "Mastercard",
    source: "Telegram Channel",
    country: "UK",
    date: "2024-01-14",
    status: "Investigating",
  },
  {
    id: "CL-2024-003",
    cardNumber: "3714496353989012",
    expiryDate: "06/26",
    cardType: "Amex",
    source: "Breach Database",
    country: "DE",
    date: "2024-01-13",
    status: "Blocked",
  },
  {
    id: "CL-2024-004",
    cardNumber: "4000123499998888",
    expiryDate: "01/29",
    cardType: "Visa",
    source: "Pastebin",
    country: "US",
    date: "2024-01-12",
    status: "New",
  },
  {
    id: "CL-2024-005",
    cardNumber: "6011111111111234",
    expiryDate: "03/27",
    cardType: "Discover",
    source: "Dark Web",
    country: "CA",
    date: "2024-01-11",
    status: "Investigating",
  },
  {
    id: "CL-2024-006",
    cardNumber: "4532123456789012",
    expiryDate: "12/25",
    cardType: "Visa",
    source: "Dark Web Market",
    country: "US",
    date: "2024-01-10",
    status: "New",
  },
  {
    id: "CL-2024-007",
    cardNumber: "5555123456789012",
    expiryDate: "08/26",
    cardType: "Mastercard",
    source: "Telegram Channel",
    country: "FR",
    date: "2024-01-09",
    status: "Investigating",
  },
  {
    id: "CL-2024-008",
    cardNumber: "378282246310005",
    expiryDate: "05/28",
    cardType: "Amex",
    source: "Breach Database",
    country: "US",
    date: "2024-01-08",
    status: "Blocked",
  },
  {
    id: "CL-2024-009",
    cardNumber: "4111111111111428",
    expiryDate: "11/27",
    cardType: "Visa",
    source: "Pastebin",
    country: "UK",
    date: "2024-01-07",
    status: "New",
  },
  {
    id: "CL-2024-010",
    cardNumber: "5105105105105100",
    expiryDate: "04/29",
    cardType: "Mastercard",
    source: "Dark Web Market",
    country: "CA",
    date: "2024-01-06",
    status: "Under Review",
  },
  {
    id: "CL-2024-011",
    cardNumber: "6011111111111117",
    expiryDate: "07/26",
    cardType: "Discover",
    source: "Telegram Channel",
    country: "US",
    date: "2024-01-05",
    status: "Investigating",
  },
  {
    id: "CL-2024-012",
    cardNumber: "4000000000000002",
    expiryDate: "10/28",
    cardType: "Visa",
    source: "Breach Database",
    country: "DE",
    date: "2024-01-04",
    status: "Blocked",
  },
]

const statusOptions = ["All Status", "New", "Investigating", "Blocked", "Resolved"]

const maskCardNumber = (cardNumber: string) => {
  const last4 = cardNumber.slice(-4)
  return `**** **** **** ${last4}`
}

const formatCardNumber = (cardNumber: string) => {
  // Remove any existing spaces
  const cleaned = cardNumber.replace(/\s/g, '')
  // Add space every 4 digits
  return cleaned.replace(/(.{4})/g, '$1 ').trim()
}

export default function CardLeaksPage() {
  const { toast } = useToast()
  const { selectedOrganizations } = useThreatHubUI()
  const [records, setRecords] = useState(cardRecords)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All Status")
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({})
  const [drawerCardVisible, setDrawerCardVisible] = useState(false)
  
  // Sorting state
  const [sortColumn, setSortColumn] = useState<"Leak ID" | "Expiry Date" | "Card Type" | "Source" | "Country" | "Date" | "Status">("Date")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState("1")
  const [pageSize, setPageSize] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('cubex-leaks-page-size')
        if (saved) {
          const parsed = parseInt(saved, 10)
          if (!isNaN(parsed) && [10, 25, 50, 100].includes(parsed)) {
            return parsed
          }
        }
      } catch (error) {
        console.warn('Failed to read page size from localStorage:', error)
      }
    }
    return 25
  })

  const filteredRecords = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    const filtered = records.filter((record) => {
      // For mock data: if orgId doesn't exist or is undefined, show for all orgs
      // For real data: filter by selected organizations
      const matchesOrg =
        !record.orgId || // Mock data without orgId shows for all
        selectedOrganizations.length === 0 || 
        selectedOrganizations.includes(record.orgId)
      const matchesStatus = statusFilter === "All Status" || record.status === statusFilter
      const matchesSearch =
        !normalized ||
        record.id.toLowerCase().includes(normalized) ||
        record.cardType.toLowerCase().includes(normalized) ||
        record.source.toLowerCase().includes(normalized)
      return matchesOrg && matchesStatus && matchesSearch
    })

    // Sort filtered data
    const sorted = [...filtered]
    sorted.sort((a, b) => {
      let comparison = 0
      
      switch (sortColumn) {
        case "Leak ID": {
          const idA = (a.id || "").toLowerCase()
          const idB = (b.id || "").toLowerCase()
          comparison = idA.localeCompare(idB)
          break
        }
        case "Expiry Date": {
          // Sort by expiry date (MM/YY format)
          const expiryA = a.expiryDate || ""
          const expiryB = b.expiryDate || ""
          comparison = expiryA.localeCompare(expiryB)
          break
        }
        case "Card Type": {
          const typeA = (a.cardType || "").toLowerCase()
          const typeB = (b.cardType || "").toLowerCase()
          comparison = typeA.localeCompare(typeB)
          break
        }
        case "Source": {
          const sourceA = (a.source || "").toLowerCase()
          const sourceB = (b.source || "").toLowerCase()
          comparison = sourceA.localeCompare(sourceB)
          break
        }
        case "Country": {
          const countryA = (a.country || "").toLowerCase()
          const countryB = (b.country || "").toLowerCase()
          comparison = countryA.localeCompare(countryB)
          break
        }
        case "Date": {
          // Sort by date
          let dateA: Date
          let dateB: Date
          
          try {
            dateA = a.date ? new Date(a.date) : new Date(0)
          } catch {
            dateA = new Date(0)
          }
          
          try {
            dateB = b.date ? new Date(b.date) : new Date(0)
          } catch {
            dateB = new Date(0)
          }
          
          comparison = dateA.getTime() - dateB.getTime()
          break
        }
        case "Status": {
          const statusA = (a.status || "").toLowerCase()
          const statusB = (b.status || "").toLowerCase()
          comparison = statusA.localeCompare(statusB)
          break
        }
      }
      
      // Apply sort direction
      return sortDirection === "asc" ? comparison : -comparison
    })
    
    return sorted
  }, [records, searchQuery, selectedOrganizations, statusFilter, sortColumn, sortDirection])

  // Apply client-side pagination to filtered records
  const paginatedRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    const endIndex = startIndex + pageSize
    return filteredRecords.slice(startIndex, endIndex)
  }, [filteredRecords, currentPage, pageSize])

  // Pagination calculations
  const totalRecords = filteredRecords.length
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
  const showingFrom = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const showingTo = totalRecords === 0 ? 0 : Math.min(currentPage * pageSize, totalRecords)

  // Pagination handlers
  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    if (pageNum >= 1 && pageNum <= totalPages && !isNaN(pageNum)) {
      setCurrentPage(pageNum)
    } else {
      setPageInput(String(currentPage))
    }
  }

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handlePageInputSubmit()
      e.currentTarget.blur()
    }
  }

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  // Save pageSize to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cubex-leaks-page-size', String(pageSize))
      } catch (error) {
        console.warn('Failed to save page size to localStorage:', error)
      }
    }
  }, [pageSize])

  // Reset page when page size changes
  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
  }, [pageSize])

  // Sync pageInput with currentPage
  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  useEffect(() => {
    if (!paginatedRecords.length) {
      setSelectedRecordId(null)
      setIsDrawerOpen(false)
      return
    }
    if (selectedRecordId && !paginatedRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(paginatedRecords[0].id)
    }
  }, [paginatedRecords, selectedRecordId])

  const selectedRecord =
    filteredRecords.find((record) => record.id === selectedRecordId) ?? paginatedRecords[0]

  // Generate chart data from records
  const cardTrend = useMemo(() => generateChartData(records), [records])

  const openDetails = (recordId: string) => {
    setSelectedRecordId(recordId)
    setIsDrawerOpen(true)
  }

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: "Copied", description: value })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy value." })
    }
  }

  const handleSort = (column: "Leak ID" | "Expiry Date" | "Card Type" | "Source" | "Country" | "Date" | "Status") => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  const handleStatusChange = (recordId: string, status: string) => {
    toast({ title: "Status updated", description: `Status set to ${status}.` })
    setRecords((prev) =>
      prev.map((record) => (record.id === recordId ? { ...record, status } : record)),
    )
  }

  const renderTooltip = ({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) => {
    if (!active || !payload?.length) return null
    const total = payload.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
    return (
      <div className="min-w-[180px] rounded-lg border border-border bg-background px-3 py-2 text-xs shadow-lg">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-muted-foreground">Total leaks: {total}</p>
        <div className="mt-2 space-y-1">
          {payload.map((entry) => (
            <div key={entry.dataKey} className="flex items-center justify-between text-muted-foreground">
              <span>{entry.name}</span>
              <span className="font-medium text-foreground">{entry.value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-balance">Card Leaks</h1>
            <p className="text-sm text-muted-foreground">Monitor exposed payment card data.</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="bg-transparent"
            onClick={() => toast({ title: "Export started", description: "Preparing card leaks export." })}
          >
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
        <CubeXLeaksTabs />
      </div>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <CardTitle>Card Leaks Over Time</CardTitle>
          <p className="text-xs text-muted-foreground">Volume trends across card leak sources.</p>
        </CardHeader>
        <CardContent>
          {cardTrend.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
              No data available
            </div>
          ) : (
            <ChartContainer
              className="h-56 w-full"
              config={{
                new: { label: "New", color: "#f59e0b" },
                investigating: { label: "Investigating", color: "#38bdf8" },
                blocked: { label: "Blocked", color: "#ef4444" },
                resolved: { label: "Resolved", color: "#22c55e" },
                underReview: { label: "Under Review", color: "#8b5cf6" },
              }}
            >
              <LineChart data={cardTrend}>
                <CartesianGrid strokeDasharray="4 4" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} />
                <RechartsTooltip content={renderTooltip} />
                <Legend />
                <Line dataKey="new" name="New" stroke="var(--color-new)" strokeWidth={2} dot={false} />
                <Line
                  dataKey="investigating"
                  name="Investigating"
                  stroke="var(--color-investigating)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="underReview"
                  name="Under Review"
                  stroke="var(--color-underReview)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="blocked"
                  name="Blocked"
                  stroke="var(--color-blocked)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line dataKey="resolved" name="Resolved" stroke="var(--color-resolved)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Card Records</CardTitle>
              <p className="text-xs text-muted-foreground">{totalRecords} records found</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by ID, card type, source..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-9 w-56"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox disabled aria-label="Select all card records" />
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Leak ID")}
                  >
                    <div className="flex items-center gap-1">
                      Leak ID
                      {sortColumn === "Leak ID" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead>Card Number</TableHead>
                  <TableHead />
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Expiry Date")}
                  >
                    <div className="flex items-center gap-1">
                      Expiry Date
                      {sortColumn === "Expiry Date" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Card Type")}
                  >
                    <div className="flex items-center gap-1">
                      Card Type
                      {sortColumn === "Card Type" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Source")}
                  >
                    <div className="flex items-center gap-1">
                      Source
                      {sortColumn === "Source" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Country")}
                  >
                    <div className="flex items-center gap-1">
                      Country
                      {sortColumn === "Country" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Date")}
                  >
                    <div className="flex items-center gap-1">
                      Date
                      {sortColumn === "Date" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Status")}
                  >
                    <div className="flex items-center gap-1">
                      Status
                      {sortColumn === "Status" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                      No records found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRecords.map((record) => {
                  const isCardVisible = revealedCards[record.id]
                  return (
                    <TableRow key={record.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Checkbox aria-label={`Select ${record.id}`} />
                      </TableCell>
                      <TableCell className="font-medium text-foreground">{record.id}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs">
                            {isCardVisible ? formatCardNumber(record.cardNumber) : maskCardNumber(record.cardNumber)}
                          </span>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() =>
                              setRevealedCards((prev) => ({ ...prev, [record.id]: !prev[record.id] }))
                            }
                          >
                            {isCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={() => handleCopy(record.cardNumber)}
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>Copy card number</TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell>{record.expiryDate}</TableCell>
                      <TableCell>{record.cardType}</TableCell>
                      <TableCell>{record.source}</TableCell>
                      <TableCell>{record.country ?? "--"}</TableCell>
                      <TableCell>{record.date}</TableCell>
                      <TableCell>
                        <Select value={record.status} onValueChange={(value) => handleStatusChange(record.id, value)}>
                          <SelectTrigger className="h-8 w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {statusOptions
                              .filter((status) => status !== "All Status")
                              .map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-transparent"
                          onClick={() => openDetails(record.id)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
                )}
              </TableBody>
            </Table>
          </div>

          {totalRecords > 0 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {totalRecords === 0
                    ? "No records to display"
                    : `Showing ${showingFrom}-${showingTo} of ${totalRecords} records`}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Rows per page:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      setPageSize(Number(value))
                      setCurrentPage(1)
                      setPageInput("1")
                    }}
                  >
                    <SelectTrigger className="h-8 w-[80px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={currentPage <= 1}
                    onClick={handlePreviousPage}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm">Page</span>
                  <Input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={pageInput}
                    onChange={(e) => handlePageInputChange(e.target.value)}
                    onKeyDown={handlePageInputKeyDown}
                    onBlur={handlePageInputSubmit}
                    className="w-16 h-8 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                  />
                  <span className="text-sm">
                    of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={currentPage >= totalPages || totalRecords === 0}
                    onClick={handleNextPage}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <>
        {/* Backdrop overlay */}
        {isDrawerOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden="true"
          />
        )}
        <div
          className={cn(
            "fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
            isDrawerOpen ? "translate-x-0" : "translate-x-full",
            isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
          )}
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            // Prevent closing when clicking inside the drawer
            e.stopPropagation()
          }}
        >
        {selectedRecord && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Card Leak</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedRecord.id}</p>
                <p className="text-xs text-muted-foreground">{selectedRecord.date}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Card Shape Visual */}
              <div className="relative rounded-xl border border-border/70 bg-gradient-to-br from-card to-card/80 p-6 shadow-lg">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">SOURCE</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.source}</p>
                  </div>
                  <Badge variant="secondary" className="ml-2">
                    {selectedRecord.status}
                  </Badge>
                </div>
                
                <div className="mb-6">
                  <p className="text-2xl font-mono font-semibold text-foreground tracking-wider mb-2">
                    {drawerCardVisible ? formatCardNumber(selectedRecord.cardNumber) : maskCardNumber(selectedRecord.cardNumber)}
                  </p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">DETECTED</p>
                      <p className="text-sm font-medium text-foreground">{selectedRecord.date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setDrawerCardVisible((prev) => !prev)}
                      >
                        {drawerCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => handleCopy(selectedRecord.cardNumber)}
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between pt-4 border-t border-border/50">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">CARD TYPE</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.cardType}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">EXPIRY</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.expiryDate}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Card Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: "Card Number",
                      value: drawerCardVisible ? formatCardNumber(selectedRecord.cardNumber) : maskCardNumber(selectedRecord.cardNumber),
                      isCard: true,
                    },
                    { label: "Expiry Date", value: selectedRecord.expiryDate },
                    { label: "Card Type", value: selectedRecord.cardType },
                    { label: "Source", value: selectedRecord.source },
                    { label: "Country", value: selectedRecord.country ?? "--" },
                    { label: "Date", value: selectedRecord.date },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-muted/10 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{item.value}</span>
                        {item.isCard && (
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setDrawerCardVisible((prev) => !prev)}
                          >
                            {drawerCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                    <Select
                      value={selectedRecord.status}
                      onValueChange={(value) => handleStatusChange(selectedRecord.id, value)}
                    >
                      <SelectTrigger className="mt-2 h-8 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions
                          .filter((status) => status !== "All Status")
                          .map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">Raw JSON Details</p>
                  <Button size="sm" variant="outline" className="bg-transparent" onClick={() => handleCopy(JSON.stringify(selectedRecord, null, 2))}>
                    <FileJson className="mr-2 h-4 w-4" />
                    Copy JSON
                  </Button>
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-foreground">
                  {JSON.stringify(selectedRecord, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
      </>
    </div>
  )
}
