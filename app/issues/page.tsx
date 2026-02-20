"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Filter, MoreVertical, Download, UserPlus, AlertTriangle, Eye, Plus, Edit } from "lucide-react"
import { useEffect, useMemo, useState, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import type { ApiIssue } from "./types"

export default function IssuesPage() {
  const router = useRouter()
  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [apiIssues, setApiIssues] = useState<ApiIssue[]>([])
  const [apiIssuesLoading, setApiIssuesLoading] = useState(true)
  const [apiIssuesError, setApiIssuesError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const userType = (res.data as { userType?: string })?.userType ?? null
      setProfileUserType(userType)
    })
    return () => { cancelled = true }
  }, [])

  const fetchIssues = useCallback(() => {
    setApiIssuesLoading(true)
    setApiIssuesError(null)
    fetch("/api/issues", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (Array.isArray(data)) {
          setApiIssues(data)
        } else if (data?.error) {
          setApiIssuesError(data.error)
          setApiIssues([])
        } else {
          setApiIssues(Array.isArray(data?.data) ? data.data : Array.isArray(data?.issues) ? data.issues : [])
        }
      })
      .catch((err) => {
        setApiIssuesError(err?.message ?? "Failed to load issues")
        setApiIssues([])
      })
      .finally(() => setApiIssuesLoading(false))
  }, [])

  useEffect(() => {
    fetchIssues()
  }, [fetchIssues])

  const isInternalUser = profileUserType !== null && String(profileUserType).toLowerCase() === "internal"
  const isClientUser = profileUserType !== null && String(profileUserType).toLowerCase() === "client"
  const canCreateIssue = isInternalUser
  const canEditIssue = isInternalUser
  const canChangeSeverityStatus = isInternalUser

  const issues: ApiIssue[] = useMemo(() => apiIssues, [apiIssues])

  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [filterSeverity, setFilterSeverity] = useState("all")

  useEffect(() => {
    setSelectedRows((prev) => {
      const filtered = prev.filter((id) => issues.some((issue) => String(issue.id) === id))
      return filtered.length === prev.length ? prev : filtered
    })
  }, [issues])

  const visibleIssues = useMemo(() => {
    return issues.filter((issue) => {
      const sev = (issue.severity ?? "").toLowerCase()
      return filterSeverity === "all" || sev === filterSeverity
    })
  }, [issues, filterSeverity])

  const getSeverityBadge = (severity: string) => {
    const s = (severity ?? "").toLowerCase()
    switch (s) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>
      case "high":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
      case "medium":
        return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
      case "low":
        return (
          <Badge variant="outline" className="border-chart-3 text-chart-3">
            Low
          </Badge>
        )
      case "info":
        return <Badge variant="secondary">Info</Badge>
      default:
        return <Badge variant="outline">{severity || "—"}</Badge>
    }
  }

  const toggleRowSelection = (id: string) => {
    setSelectedRows((prev) => (prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]))
  }

  const toggleAllRows = () => {
    setSelectedRows((prev) => (prev.length === visibleIssues.length ? [] : visibleIssues.map((i) => String(i.id))))
  }

  const severityCount = (s: string) => issues.filter((i) => (i.severity ?? "").toLowerCase() === s).length
  const criticalCount = severityCount("critical")
  const highCount = severityCount("high")
  const mediumCount = severityCount("medium")
  const lowCount = severityCount("low")
  const infoCount = severityCount("info")

  const allIssuesSelected = visibleIssues.length > 0 && selectedRows.length === visibleIssues.length
  const issuesIndeterminate = selectedRows.length > 0 && selectedRows.length < visibleIssues.length
  const issuesHeaderCheckbox = allIssuesSelected ? true : issuesIndeterminate ? "indeterminate" : false

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Issues & Vulnerabilities</h1>
              <p className="mt-1 text-muted-foreground">Track and manage security findings</p>
              {apiIssuesLoading && (
                <p className="mt-1 text-sm text-muted-foreground">Loading issues…</p>
              )}
              {apiIssuesError && !apiIssuesLoading && (
                <p className="mt-1 text-sm text-destructive">{apiIssuesError}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              {canCreateIssue && (
                <Link href="/issues/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Issue
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Severity Summary */}
          <div className="mb-6 grid gap-4 md:grid-cols-5">
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Critical</p>
                  <p className="text-2xl font-bold text-destructive">{criticalCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-destructive" />
              </CardContent>
            </Card>
            <Card className="border-orange-500/50 bg-orange-500/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">High</p>
                  <p className="text-2xl font-bold text-orange-500">{highCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-orange-500" />
              </CardContent>
            </Card>
            <Card className="border-yellow-500/50 bg-yellow-500/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Medium</p>
                  <p className="text-2xl font-bold text-yellow-500">{mediumCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-yellow-500" />
              </CardContent>
            </Card>
            <Card className="border-chart-3/50 bg-chart-3/5">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Low</p>
                  <p className="text-2xl font-bold text-chart-3">{lowCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-chart-3" />
              </CardContent>
            </Card>
            <Card className="border-muted bg-muted/30">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Info</p>
                  <p className="text-2xl font-bold text-muted-foreground">{infoCount}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>

          {/* Filters Bar */}
          <Card className="mb-4">
            <CardContent className="flex flex-wrap items-center gap-4 p-4">
              <div className="flex-1">
                <Input placeholder="Search issues..." className="max-w-sm" />
              </div>
              <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severity</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon">
                <Filter className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          {/* Bulk Actions */}
          {selectedRows.length > 0 && (
            <Card className="mb-4 border-primary">
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-sm text-muted-foreground">{selectedRows.length} issues selected</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Assign
                  </Button>
                  <Button variant="outline" size="sm">
                    Mark as Resolved
                  </Button>
                  <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Export
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Issues Table */}
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox checked={issuesHeaderCheckbox} onCheckedChange={toggleAllRows} />
                    </TableHead>
                    <TableHead className="w-14">ID</TableHead>
                    <TableHead className="min-w-[140px]">Issue Key</TableHead>
                    <TableHead className="min-w-[200px]">Name</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Exposure Vector</TableHead>
                    <TableHead>Exposure Domain</TableHead>
                    <TableHead>Asset Input</TableHead>
                    <TableHead className="text-right">Updated</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleIssues.length === 0 && !apiIssuesLoading && (
                    <TableRow>
                      <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                        {apiIssuesError ? apiIssuesError : "No issues found."}
                      </TableCell>
                    </TableRow>
                  )}
                  {visibleIssues.map((issue) => (
                    <TableRow
                      key={issue.id}
                      className="cursor-pointer hover:bg-accent/50"
                      onClick={() => router.push(`/issues/${issue.id}`)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedRows.includes(String(issue.id))}
                          onCheckedChange={() => toggleRowSelection(String(issue.id))}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">{issue.id}</TableCell>
                      <TableCell className="font-mono text-xs">{issue.issue_key}</TableCell>
                      <TableCell>
                        <p className="font-medium text-balance max-w-md truncate" title={issue.issue_name}>
                          {issue.issue_name}
                        </p>
                      </TableCell>
                      <TableCell>{getSeverityBadge(issue.severity)}</TableCell>
                      <TableCell className="text-sm">{issue.issue_type}</TableCell>
                      <TableCell className="text-sm max-w-[140px] truncate" title={issue.exposure_vector}>
                        {issue.exposure_vector}
                      </TableCell>
                      <TableCell className="text-sm max-w-[140px] truncate" title={issue.exposure_domain}>
                        {issue.exposure_domain}
                      </TableCell>
                      <TableCell className="text-sm">{issue.asset_input}</TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {issue.updatedAt ? new Date(issue.updatedAt).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <Link href={`/issues/${issue.id}`}>
                              <DropdownMenuItem>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                            </Link>
                            {canEditIssue && (
                              <Link href={`/issues/${issue.id}/edit`}>
                                <DropdownMenuItem>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit Issue
                                </DropdownMenuItem>
                              </Link>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
