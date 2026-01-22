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
import { Copy, Download, Eye, EyeOff, FileJson, X } from "lucide-react"

const cardTrend = [
  { date: "Sep 10", new: 5, underReview: 2, falsePositive: 1, resolved: 1 },
  { date: "Sep 13", new: 4, underReview: 3, falsePositive: 1, resolved: 2 },
  { date: "Sep 16", new: 3, underReview: 2, falsePositive: 2, resolved: 3 },
  { date: "Sep 19", new: 2, underReview: 2, falsePositive: 1, resolved: 4 },
  { date: "Sep 22", new: 1, underReview: 1, falsePositive: 1, resolved: 5 },
]

const cardRecords = [
  {
    id: "CL-4421",
    cardNumber: "4111111111111428",
    expiryDate: "09/27",
    cardType: "Visa",
    source: "Dark Web",
    country: "US",
    date: "2025-09-22",
    status: "New",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "CL-4426",
    cardNumber: "5555555555558823",
    expiryDate: "02/28",
    cardType: "Mastercard",
    source: "Leak Forum",
    country: "UK",
    date: "2025-09-21",
    status: "Under Review",
    orgId: "org-nimbus",
    orgName: "Nimbus Retail",
  },
  {
    id: "CL-4431",
    cardNumber: "371449635398431",
    expiryDate: "06/26",
    cardType: "Amex",
    source: "Chat Log",
    country: "DE",
    date: "2025-09-20",
    status: "Resolved",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "CL-4438",
    cardNumber: "4000123499998888",
    expiryDate: "01/29",
    cardType: "Visa",
    source: "Pastebin",
    country: "US",
    date: "2025-09-19",
    status: "False Positive",
    orgId: "org-cybercube",
    orgName: "CyberCube",
  },
  {
    id: "CL-4444",
    cardNumber: "6011111111111234",
    expiryDate: "03/27",
    cardType: "Discover",
    source: "Dark Web",
    country: "CA",
    date: "2025-09-18",
    status: "Under Review",
    orgId: "org-nimbus",
    orgName: "Nimbus Retail",
  },
]

const statusOptions = ["All Status", "New", "Under Review", "False Positive", "Resolved"]

const maskCardNumber = (cardNumber: string) => {
  const last4 = cardNumber.slice(-4)
  return `**** **** **** ${last4}`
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

  const dateRange = useMemo(() => {
    const dates = records.map((record) => new Date(record.date))
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())))
    const start = new Date(latest)
    start.setDate(latest.getDate() - 30)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(latest) }
  }, [records])

  const filteredRecords = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return records.filter((record) => {
      const matchesOrg =
        selectedOrganizations.length === 0 || selectedOrganizations.includes(record.orgId)
      const matchesStatus = statusFilter === "All Status" || record.status === statusFilter
      const matchesSearch =
        !normalized ||
        record.id.toLowerCase().includes(normalized) ||
        record.cardType.toLowerCase().includes(normalized) ||
        record.source.toLowerCase().includes(normalized)
      const recordDate = new Date(record.date)
      const matchesDate =
        recordDate >= new Date(dateRange.from) && recordDate <= new Date(dateRange.to)
      return matchesOrg && matchesStatus && matchesSearch && matchesDate
    })
  }, [dateRange.from, dateRange.to, records, searchQuery, selectedOrganizations, statusFilter])

  useEffect(() => {
    if (!filteredRecords.length) {
      setSelectedRecordId(null)
      setIsDrawerOpen(false)
      return
    }
    if (selectedRecordId && !filteredRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(filteredRecords[0].id)
    }
  }, [filteredRecords, selectedRecordId])

  const selectedRecord =
    filteredRecords.find((record) => record.id === selectedRecordId) ?? filteredRecords[0]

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
                underReview: { label: "Under Review", color: "#38bdf8" },
                falsePositive: { label: "False Positive", color: "#94a3b8" },
                resolved: { label: "Resolved", color: "#22c55e" },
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
                  dataKey="underReview"
                  name="Under Review"
                  stroke="var(--color-underReview)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  dataKey="falsePositive"
                  name="False Positive"
                  stroke="var(--color-falsePositive)"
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
              <p className="text-xs text-muted-foreground">{filteredRecords.length} records found</p>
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
                  <TableHead>Leak ID</TableHead>
                  <TableHead>Card Number</TableHead>
                  <TableHead />
                  <TableHead>Expiry Date</TableHead>
                  <TableHead>Card Type</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRecords.map((record) => {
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
                            {isCardVisible ? record.cardNumber : maskCardNumber(record.cardNumber)}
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
                })}
              </TableBody>
            </Table>
          </div>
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
              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Card Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: "Card Number",
                      value: drawerCardVisible ? selectedRecord.cardNumber : maskCardNumber(selectedRecord.cardNumber),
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
