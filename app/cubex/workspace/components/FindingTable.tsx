"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { Edit, Trash2, X } from "lucide-react"
import { severityMap, statusOptions } from "../utils/finding-helpers"
import { extractDomainFromUrl, normalizeUrl } from "../utils/finding-transformers"

type Finding = any

type FindingTableProps = {
  findings: Finding[]
  selectedFindingId: string
  onFindingSelect: (findingId: string) => void
  statusOverrides: Record<string, string>
  onStatusChange: (findingId: string, status: string) => void
  isUpdatingStatus: string | null
  onEdit: (finding: Finding) => void
  onDelete: (finding: Finding) => void
  isDeletingFinding: string | null
  availableSubsections: string[]
  activeSubsection: string
  onSubsectionChange: (subsection: string) => void
  isLoading: boolean
  onAddFinding: () => void
}

export function FindingTable({
  findings,
  selectedFindingId,
  onFindingSelect,
  statusOverrides,
  onStatusChange,
  isUpdatingStatus,
  onEdit,
  onDelete,
  isDeletingFinding,
  availableSubsections,
  activeSubsection,
  onSubsectionChange,
  isLoading,
  onAddFinding,
}: FindingTableProps) {
  if (isLoading) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        Loading findings...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={activeSubsection} onValueChange={onSubsectionChange}>
          <TabsList className="flex flex-wrap">
            {availableSubsections.map((subsection) => (
              <TabsTrigger key={subsection} value={subsection}>
                {subsection}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button
          size="sm"
          variant="default"
          className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
          onClick={onAddFinding}
        >
          Add finding
        </Button>
      </div>

      {findings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
          No findings yet. Add a manual finding or wait for automated discovery.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">Select</TableHead>
                  <TableHead>Finding</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last Modified</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {findings.map((finding) => {
                  const isSelected = selectedFindingId === finding.id
                  const currentStatus = statusOverrides[finding.id] ?? finding.status
                  const isEditable = [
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
                  ].includes(finding.section)

                  return (
                    <TableRow
                      key={finding.id}
                      className={cn(
                        "cursor-pointer text-xs transition hover:bg-muted/30",
                        isSelected && "bg-muted/20",
                      )}
                      onClick={() => onFindingSelect(finding.id)}
                    >
                      <TableCell>
                        <input
                          type="radio"
                          name="workspace-finding"
                          checked={isSelected}
                          onChange={() => onFindingSelect(finding.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-foreground">
                              {finding.public_id || finding.findingId || finding.id}
                            </p>
                            {finding.organization?.name ? (
                              <Badge
                                variant="outline"
                                className="bg-purple-500/20 text-purple-400 border-purple-500/50"
                              >
                                {finding.organization.name}
                              </Badge>
                            ) : null}
                          </div>
                          {(() => {
                            // For Domain Watch, show only domain (without protocol)
                            if (finding.section === "Domain Watch") {
                              const domain = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
                              return domain ? <p className="text-muted-foreground">{domain}</p> : null
                            }
                            // For other sections, show URL as normal
                            return finding.url ? <p className="text-muted-foreground">{finding.url}</p> : null
                          })()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={severityMap[finding.severity] || "secondary"}>
                          {finding.severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {currentStatus === "Approved" ? (
                          <Badge
                            className="bg-green-500/20 text-green-400 border-green-500/50 shadow-[0_0_8px_rgba(34,197,94,0.3)] hover:shadow-[0_0_12px_rgba(34,197,94,0.4)] transition-shadow"
                            variant="outline"
                          >
                            Approved
                          </Badge>
                        ) : (
                          <Select
                            value={currentStatus}
                            onValueChange={(value) => onStatusChange(finding.id, value)}
                            disabled={isUpdatingStatus === finding.id}
                          >
                            <SelectTrigger className="h-8 w-[160px] text-xs">
                              <SelectValue
                                placeholder={isUpdatingStatus === finding.id ? "Updating..." : "Update status"}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {statusOptions.map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{finding.source}</Badge>
                      </TableCell>
                      <TableCell>{finding.created}</TableCell>
                      <TableCell>{finding.modified}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-wrap justify-center gap-2">
                          <Button
                            size="sm"
                            variant="default"
                            className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
                            disabled={
                              isUpdatingStatus === finding.id || currentStatus === "Approved"
                            }
                            onClick={(e) => {
                              e.stopPropagation()
                              onStatusChange(finding.id, "Approved")
                            }}
                          >
                            Escalate
                          </Button>
                          {isEditable && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onEdit(finding)
                                }}
                                disabled={isDeletingFinding === finding.id}
                                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onDelete(finding)
                                }}
                                disabled={isDeletingFinding === finding.id}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                {isDeletingFinding === finding.id ? (
                                  <X className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  )
}
