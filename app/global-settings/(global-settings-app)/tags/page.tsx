"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"
import { Download, Loader2, Plus, Search } from "lucide-react"

type TagPlatform = "CUBEX" | "CUBESIGHT"
type TagStatus = "ACTIVE" | "ARCHIVED" | "DELETED"

type TagInventoryItem = {
  id: string | number
  name: string
  description?: string | null
  platform: TagPlatform | string
  status: TagStatus | string
  color?: string | null
  createdAt?: string
  updatedAt?: string
}

const colorPalette = [
  { name: "Red", value: "#ef4444" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Emerald", value: "#10b981" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Slate", value: "#64748b" },
]

const defaultColor = colorPalette[0]?.value ?? "#ef4444"

const normalizePlatform = (platform: string | undefined | null): TagPlatform => {
  if (!platform) return "CUBEX"
  const value = platform.toUpperCase()
  return value === "CUBESIGHT" ? "CUBESIGHT" : "CUBEX"
}

const normalizeStatus = (status: string | undefined | null): TagStatus => {
  if (!status) return "ACTIVE"
  const value = status.toUpperCase()
  if (value === "ARCHIVED") return "ARCHIVED"
  if (value === "DELETED") return "DELETED"
  return "ACTIVE"
}

const platformLabel = (platform: string): "CubeX" | "CubeSight" => {
  return normalizePlatform(platform) === "CUBEX" ? "CubeX" : "CubeSight"
}

const statusLabel = (status: string): "Active" | "Archived" | "Deleted" => {
  const normalized = normalizeStatus(status)
  if (normalized === "ARCHIVED") return "Archived"
  if (normalized === "DELETED") return "Deleted"
  return "Active"
}

const formatDate = (value?: string) => {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"
  return date.toLocaleString()
}

export default function TagInventoryPage() {
  const router = useRouter()
  const { canSeeTagInventory } = usePermissions()

  const [tags, setTags] = useState<TagInventoryItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [activeActionTagId, setActiveActionTagId] = useState<string | number | null>(null)
  const [editingTag, setEditingTag] = useState<TagInventoryItem | null>(null)

  const [search, setSearch] = useState("")
  const [platformFilter, setPlatformFilter] = useState<"ALL" | TagPlatform>("ALL")
  const [statusFilter, setStatusFilter] = useState<"ALL" | TagStatus>("ALL")
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [selectedColor, setSelectedColor] = useState(defaultColor)
  const [selectedPlatform, setSelectedPlatform] = useState<TagPlatform>("CUBEX")

  useEffect(() => {
    if (!canSeeTagInventory) {
      router.replace("/global-settings")
    }
  }, [canSeeTagInventory, router])

  const fetchTags = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await apiClient.get<TagInventoryItem[]>("/tag-inventory", undefined, true)
      if (response.error) {
        toast.error(response.error || "Failed to load tags")
        setTags([])
        return
      }

      const data = extractArrayData(response)
      setTags(data)
    } catch (error: any) {
      toast.error(error?.message || "Failed to load tags")
      setTags([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!canSeeTagInventory) return
    void fetchTags()
  }, [canSeeTagInventory, fetchTags])

  const resetForm = useCallback(() => {
    setFormName("")
    setFormDescription("")
    setSelectedColor(defaultColor)
    setSelectedPlatform("CUBEX")
    setEditingTag(null)
  }, [])

  const openCreateDialog = () => {
    resetForm()
    setIsDialogOpen(true)
  }

  const openEditDialog = (tag: TagInventoryItem) => {
    setEditingTag(tag)
    setFormName(tag.name ?? "")
    setFormDescription(tag.description ?? "")
    setSelectedColor(tag.color || defaultColor)
    setSelectedPlatform(normalizePlatform(tag.platform))
    setIsDialogOpen(true)
  }

  const closeDialog = () => {
    setIsDialogOpen(false)
    resetForm()
  }

  const handleSaveTag = async () => {
    const name = formName.trim()
    if (!name) {
      toast.error("Tag name is required")
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        name,
        description: formDescription.trim() || undefined,
        platform: selectedPlatform,
        color: selectedColor,
      }

      const response = editingTag
        ? await apiClient.patch(`/tag-inventory/${editingTag.id}`, payload, undefined, true)
        : await apiClient.post("/tag-inventory", payload, undefined, true)

      if (response.error) {
        toast.error(response.error || "Failed to save tag")
        return
      }

      toast.success(editingTag ? "Tag updated successfully" : "Tag created successfully")
      closeDialog()
      await fetchTags()
    } catch (error: any) {
      toast.error(error?.message || "Failed to save tag")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleArchiveTag = async (tag: TagInventoryItem) => {
    const normalizedStatus = normalizeStatus(tag.status)
    if (normalizedStatus === "ARCHIVED" || normalizedStatus === "DELETED") return

    setActiveActionTagId(tag.id)
    try {
      const response = await apiClient.patch(`/tag-inventory/${tag.id}/archive`, undefined, undefined, true)
      if (response.error) {
        toast.error(response.error || "Failed to archive tag")
        return
      }

      toast.success("Tag archived successfully")
      await fetchTags()
    } catch (error: any) {
      toast.error(error?.message || "Failed to archive tag")
    } finally {
      setActiveActionTagId(null)
    }
  }

  const handleDeleteTag = async (tag: TagInventoryItem) => {
    const confirmed = window.confirm(`Delete tag "${tag.name}"?`)
    if (!confirmed) return

    setActiveActionTagId(tag.id)
    try {
      const response = await apiClient.delete(`/tag-inventory/${tag.id}`, undefined, true)
      if (response.error) {
        toast.error(response.error || "Failed to delete tag")
        return
      }

      toast.success("Tag deleted successfully")
      await fetchTags()
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete tag")
    } finally {
      setActiveActionTagId(null)
    }
  }

  const filteredTags = useMemo(() => {
    const query = search.trim().toLowerCase()

    return tags.filter((tag) => {
      const normalizedPlatform = normalizePlatform(tag.platform)
      const normalizedStatus = normalizeStatus(tag.status)

      if (platformFilter !== "ALL" && normalizedPlatform !== platformFilter) return false
      if (statusFilter !== "ALL" && normalizedStatus !== statusFilter) return false

      if (!query) return true
      return [
        tag.name,
        tag.description || "",
        String(tag.id),
        tag.platform,
        tag.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    })
  }, [search, tags, platformFilter, statusFilter])

  if (!canSeeTagInventory) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Tag Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Centralized source of truth for CubeX and CubeSight tags.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open)
              if (!open) resetForm()
            }}
          >
            <DialogTrigger asChild onClick={openCreateDialog}>
              <Button onClick={openCreateDialog}>
                <Plus className="mr-2 h-4 w-4" />
                Create Tag
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[90vw] max-w-[1080px] gap-0 overflow-hidden p-0 sm:max-w-[1080px]">
              <DialogHeader className="border-b border-border/60 px-6 pb-3 pt-5">
                <DialogTitle>{editingTag ? "Edit Tag" : "Create Tag"}</DialogTitle>
                <DialogDescription>
                  Create platform-specific tags from one centralized inventory.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2.5 px-6 py-3">
                <div className="grid items-stretch gap-3 md:grid-cols-[1.2fr_1fr]">
                  <Card className="h-full gap-1 rounded-xl border border-border/60 bg-muted/[0.18] py-3 shadow-sm">
                    <CardHeader className="gap-1 px-4 pb-0 pt-1">
                      <CardTitle className="text-base">Basic Info</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5 px-4 pb-3 pt-0">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tag Name</label>
                        <Input
                          placeholder="e.g. High Priority"
                          value={formName}
                          onChange={(event) => setFormName(event.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Description (optional)
                        </label>
                        <Input
                          placeholder="Short description for admins"
                          value={formDescription}
                          onChange={(event) => setFormDescription(event.target.value)}
                        />
                      </div>
                      <div className="space-y-2 pt-1">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Color</label>
                        <div className="grid grid-cols-4 gap-2">
                          {colorPalette.map((color) => (
                            <button
                              key={color.value}
                              type="button"
                              className={cn(
                                "flex h-9 items-center justify-center rounded-xl border border-border/70 bg-card/70 transition-colors hover:bg-card",
                                selectedColor === color.value && "border-primary/60 ring-2 ring-primary/40",
                              )}
                              onClick={() => setSelectedColor(color.value)}
                              title={color.name}
                            >
                              <span className="h-4 w-4 rounded-full shadow-sm" style={{ backgroundColor: color.value }} />
                            </button>
                          ))}
                        </div>
                        <Badge variant="outline" className="w-fit border-border/70 bg-muted/30">
                          Preview
                          <span
                            className="ml-2 inline-flex h-2 w-2 rounded-full"
                            style={{ backgroundColor: selectedColor }}
                          />
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="h-full gap-1 rounded-xl border border-border/60 bg-muted/[0.18] py-3 shadow-sm">
                    <CardHeader className="gap-1 px-4 pb-0 pt-1">
                      <CardTitle className="text-base">Platform</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-4 pb-3 pt-0">
                      <RadioGroup
                        value={selectedPlatform}
                        onValueChange={(value) => setSelectedPlatform(value as TagPlatform)}
                        className="grid gap-2"
                      >
                        {[
                          { value: "CUBEX", label: "CubeX" },
                          { value: "CUBESIGHT", label: "CubeSight" },
                        ].map((scope) => (
                          <label
                            key={scope.value}
                            className={cn(
                              "flex min-h-[52px] cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2 transition-colors",
                              selectedPlatform === scope.value && "border-primary/60 bg-primary/10",
                            )}
                          >
                            <RadioGroupItem value={scope.value} />
                            <p className="text-sm font-semibold">{scope.label}</p>
                          </label>
                        ))}
                      </RadioGroup>
                    </CardContent>
                  </Card>
                </div>

                <div className="flex justify-end gap-2 border-t border-border/60 pt-2.5">
                  <DialogClose asChild>
                    <Button variant="outline" onClick={closeDialog}>
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button onClick={handleSaveTag} disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Tag"
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 p-4">
        <div className="relative w-full max-w-lg">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, id, description, platform, or status..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={platformFilter} onValueChange={(value) => setPlatformFilter(value as "ALL" | TagPlatform)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Platform" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Platforms</SelectItem>
              <SelectItem value="CUBEX">CubeX</SelectItem>
              <SelectItem value="CUBESIGHT">CubeSight</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as "ALL" | TagStatus)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="ARCHIVED">Archived</SelectItem>
              <SelectItem value="DELETED">Deleted</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-xs text-muted-foreground">{filteredTags.length} tags</div>
      </div>

      <Card className="border border-border/70 bg-card/70 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Tag</TableHead>
                <TableHead>Tag ID</TableHead>
                <TableHead>Platform</TableHead>
                <TableHead className="w-[360px]">Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading tags...
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredTags.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No tags found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTags.map((tag) => {
                  const status = normalizeStatus(tag.status)
                  const isBusy = activeActionTagId === tag.id

                  return (
                    <TableRow key={tag.id} className="text-sm">
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color || defaultColor }} />
                          <span className="font-semibold text-foreground">{tag.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{tag.id}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border border-border/70 bg-muted/30">
                          {platformLabel(tag.platform)}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[360px]">
                        {tag.description?.trim() ? (
                          <span className="block truncate" title={tag.description.trim()}>
                            {tag.description.trim()}
                          </span>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            "border border-border/70",
                            status === "ACTIVE" && "bg-emerald-500/10 text-emerald-300 border-emerald-500/40",
                            status === "ARCHIVED" && "bg-amber-500/10 text-amber-300 border-amber-500/40",
                            status === "DELETED" && "bg-rose-500/10 text-rose-300 border-rose-500/40",
                          )}
                        >
                          {statusLabel(tag.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(tag.updatedAt || tag.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => openEditDialog(tag)} disabled={isBusy}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleArchiveTag(tag)}
                            disabled={status !== "ACTIVE" || isBusy}
                          >
                            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Archive"}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => void handleDeleteTag(tag)} disabled={isBusy}>
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
