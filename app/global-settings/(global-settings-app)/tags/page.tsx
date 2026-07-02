"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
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
  category?: string | null
  tagCategory?: string | null
  tag_category?: string | null
  createdAt?: string
  updatedAt?: string
}

type TagCategoryItem = {
  category: string
  normalizedCategory?: string
  tagCount: number
}

type CustomCategoryItem = {
  category: string
}

type CategoryRow = {
  category: string
  tagCount: number
  isLocal: boolean
}

type PendingCategoryDelete = {
  category: string
  relatedTagCount: number
  message?: string
}

const categoryStorageKey = "tag-inventory.categories.v1"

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

const getTagCategory = (tag: TagInventoryItem) => {
  return (tag.category ?? tag.tagCategory ?? tag.tag_category ?? "").trim()
}

const normalizeCategoryInput = (value: string) => value.trim().replace(/\s+/g, " ")

export default function TagInventoryPage() {
  const router = useRouter()
  const { canSeeTagInventory, isLoading: settingsRbacLoading } = useSettingsRbac()

  const [tags, setTags] = useState<TagInventoryItem[]>([])
  const [categories, setCategories] = useState<TagCategoryItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingCategories, setIsLoadingCategories] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCategoryActionSubmitting, setIsCategoryActionSubmitting] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false)
  const [activeActionTagId, setActiveActionTagId] = useState<string | number | null>(null)
  const [editingTag, setEditingTag] = useState<TagInventoryItem | null>(null)
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null)
  const [editingCategoryName, setEditingCategoryName] = useState("")
  const [pendingCategoryDelete, setPendingCategoryDelete] = useState<PendingCategoryDelete | null>(null)

  const [search, setSearch] = useState("")
  const [platformFilter, setPlatformFilter] = useState<"ALL" | TagPlatform>("ALL")
  const [statusFilter, setStatusFilter] = useState<"ALL" | TagStatus>("ALL")
  const [categoryFilter, setCategoryFilter] = useState("ALL")
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formCategory, setFormCategory] = useState("")
  const [newCategoryName, setNewCategoryName] = useState("")
  const [customCategories, setCustomCategories] = useState<CustomCategoryItem[]>([])
  const [hasLoadedCategories, setHasLoadedCategories] = useState(false)
  const [selectedColor, setSelectedColor] = useState(defaultColor)
  const [selectedPlatform, setSelectedPlatform] = useState<TagPlatform>("CUBEX")

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(categoryStorageKey)
      if (!raw) return

      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return

      const entries: Array<[string, CustomCategoryItem]> = parsed.flatMap((item): Array<[string, CustomCategoryItem]> => {
        if (typeof item === "string") {
          const category = normalizeCategoryInput(item)
          return category ? [[category.toLowerCase(), { category }]] : []
        }

        const category = normalizeCategoryInput(String(item?.category || ""))
        if (!category) return []

        return [[category.toLowerCase(), { category }]]
      })

      setCustomCategories(
        Array.from(new Map(entries).values()).sort((a, b) => a.category.localeCompare(b.category)),
      )
    } catch {
      setCustomCategories([])
    } finally {
      setHasLoadedCategories(true)
    }
  }, [])

  useEffect(() => {
    if (!hasLoadedCategories) return

    try {
      window.localStorage.setItem(categoryStorageKey, JSON.stringify(customCategories))
    } catch {
      // Ignore local storage write failures; existing tag categories still populate the list.
    }
  }, [customCategories, hasLoadedCategories])

  const fetchTags = useCallback(async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (platformFilter !== "ALL") {
        params.set("platform", platformFilter)
      }
      if (categoryFilter !== "ALL") {
        params.set("category", categoryFilter)
      }
      const query = params.toString()
      const response = await apiClient.get<TagInventoryItem[]>(
        query ? `/tag-inventory?${query}` : "/tag-inventory",
        undefined,
        true,
      )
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
  }, [categoryFilter, platformFilter])

  const fetchCategories = useCallback(async () => {
    setIsLoadingCategories(true)
    try {
      const response = await apiClient.get<TagCategoryItem[]>("/tag-inventory/categories", undefined, true)
      if (response.error) {
        toast.error(response.error || "Failed to load categories")
        setCategories([])
        return
      }

      const data = extractArrayData(response)
      setCategories(
        data
          .map((item) => ({
            category: normalizeCategoryInput(String(item.category || "")),
            normalizedCategory: item.normalizedCategory,
            tagCount: Number(item.tagCount) || 0,
          }))
          .filter((item) => item.category.length > 0),
      )
    } catch (error: any) {
      toast.error(error?.message || "Failed to load categories")
      setCategories([])
    } finally {
      setIsLoadingCategories(false)
    }
  }, [])

  useEffect(() => {
    if (!canSeeTagInventory) return
    void fetchTags()
    void fetchCategories()
  }, [canSeeTagInventory, fetchCategories, fetchTags])

  const resetForm = useCallback(() => {
    setFormName("")
    setFormDescription("")
    setFormCategory("")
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
    setFormCategory(getTagCategory(tag))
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

    const category = formCategory.trim()
    if (!category) {
      toast.error("Tag category is required")
      return
    }

    if (!formCategoryOptions.some((option) => option.toLowerCase() === category.toLowerCase())) {
      toast.error("Select a category from the category list")
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        name,
        description: formDescription.trim() || undefined,
        platform: selectedPlatform,
        category,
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
      const category = getTagCategory(tag)

      if (platformFilter !== "ALL" && normalizedPlatform !== platformFilter) return false
      if (statusFilter !== "ALL" && normalizedStatus !== statusFilter) return false
      if (categoryFilter !== "ALL" && category !== categoryFilter) return false

      if (!query) return true
      return [
        tag.name,
        tag.description || "",
        category,
        String(tag.id),
        tag.platform,
        tag.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    })
  }, [search, tags, platformFilter, statusFilter, categoryFilter])

  const tagCategoryUsageCounts = useMemo(() => {
    const counts = new Map<string, number>()
    tags.forEach((tag) => {
      const category = getTagCategory(tag)
      if (!category) return
      const key = category.toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    })
    return counts
  }, [tags])

  const categoryRows = useMemo<CategoryRow[]>(() => {
    const rows = new Map<string, CategoryRow>()

    categories.forEach((item) => {
      const category = normalizeCategoryInput(item.category)
      if (!category) return

      const key = category.toLowerCase()
      rows.set(key, {
        category,
        tagCount: Number(item.tagCount) || tagCategoryUsageCounts.get(key) || 0,
        isLocal: false,
      })
    })

    customCategories.forEach((item) => {
      const category = normalizeCategoryInput(item.category)
      if (!category) return

      const key = category.toLowerCase()
      if (rows.has(key)) return

      rows.set(key, {
        category,
        tagCount: tagCategoryUsageCounts.get(key) ?? 0,
        isLocal: true,
      })
    })

    tags.forEach((tag) => {
      const category = getTagCategory(tag)
      if (!category) return

      const key = category.toLowerCase()
      if (rows.has(key)) return

      rows.set(key, {
        category,
        tagCount: tagCategoryUsageCounts.get(key) ?? 0,
        isLocal: false,
      })
    })

    return Array.from(rows.values()).sort((a, b) => a.category.localeCompare(b.category))
  }, [categories, customCategories, tagCategoryUsageCounts, tags])

  const categoryOptions = useMemo(() => {
    const values = new Set(categoryRows.map((row) => row.category))
    if (categoryFilter !== "ALL") {
      values.add(categoryFilter)
    }
    return Array.from(values).sort((a, b) => a.localeCompare(b))
  }, [categoryFilter, categoryRows])

  const formCategoryOptions = useMemo(() => categoryRows.map((row) => row.category), [categoryRows])

  const handleAddCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const category = normalizeCategoryInput(newCategoryName)
    if (!category) {
      toast.error("Category name is required")
      return
    }

    if (categoryRows.some((row) => row.category.toLowerCase() === category.toLowerCase())) {
      toast.error("Category already exists")
      return
    }

    setCustomCategories((prev) =>
      [...prev, { category }].sort((a, b) => a.category.localeCompare(b.category)),
    )
    setNewCategoryName("")
    toast.success("Category added")
  }

  const handleStartEditCategory = (row: CategoryRow) => {
    setEditingCategory(row)
    setEditingCategoryName(row.category)
  }

  const handleCancelEditCategory = () => {
    setEditingCategory(null)
    setEditingCategoryName("")
  }

  const handleSaveCategoryEdit = async () => {
    if (!editingCategory) return

    const nextCategory = normalizeCategoryInput(editingCategoryName)
    if (!nextCategory) {
      toast.error("Category name is required")
      return
    }

    const isDuplicate = categoryRows.some(
      (row) =>
        row.category.toLowerCase() === nextCategory.toLowerCase() &&
        row.category.toLowerCase() !== editingCategory.category.toLowerCase(),
    )
    if (isDuplicate) {
      toast.error("Category already exists")
      return
    }

    setIsCategoryActionSubmitting(true)
    try {
      if (editingCategory.isLocal && editingCategory.tagCount === 0) {
        setCustomCategories((prev) =>
          prev
            .map((item) =>
              item.category.toLowerCase() === editingCategory.category.toLowerCase()
                ? { ...item, category: nextCategory }
                : item,
            )
            .sort((a, b) => a.category.localeCompare(b.category)),
        )
      } else {
        const response = await apiClient.patch(
          `/tag-inventory/categories/${encodeURIComponent(editingCategory.category)}`,
          {
            category: nextCategory,
          },
          undefined,
          true,
        )

        if (response.error) {
          toast.error(response.error || "Failed to update category")
          return
        }

        setCustomCategories((prev) =>
          prev.filter(
            (item) =>
              !(
                item.category.toLowerCase() === editingCategory.category.toLowerCase() ||
                item.category.toLowerCase() === nextCategory.toLowerCase()
              ),
          ),
        )
        await fetchTags()
        await fetchCategories()
      }

      if (formCategory === editingCategory.category) {
        setFormCategory(nextCategory)
      }
      if (categoryFilter === editingCategory.category) {
        setCategoryFilter(nextCategory)
      }

      toast.success("Category updated")
      handleCancelEditCategory()
    } catch (error: any) {
      toast.error(error?.message || "Failed to update category")
    } finally {
      setIsCategoryActionSubmitting(false)
    }
  }

  const removeLocalCategory = (row: CategoryRow) => {
    setCustomCategories((prev) =>
      prev.filter((item) => item.category.toLowerCase() !== row.category.toLowerCase()),
    )
    if (formCategory === row.category) {
      setFormCategory("")
    }
    if (categoryFilter === row.category) {
      setCategoryFilter("ALL")
    }
  }

  const handleDeleteCategory = async (row: CategoryRow, force = false) => {
    if (row.isLocal && row.tagCount === 0) {
      removeLocalCategory(row)
      toast.success("Category removed")
      return
    }

    setIsCategoryActionSubmitting(true)
    try {
      const params = new URLSearchParams()
      if (force) {
        params.set("force", "true")
      }
      const query = params.toString()

      const response = await apiClient.delete<any>(
        `/tag-inventory/categories/${encodeURIComponent(row.category)}${query ? `?${query}` : ""}`,
        undefined,
        true,
      )

      if (response.status === 409 || response.data?.warning) {
        setPendingCategoryDelete({
          category: row.category,
          relatedTagCount: Number(response.data?.relatedTagCount) || row.tagCount,
          message: response.data?.message,
        })
        return
      }

      if (response.error) {
        toast.error(response.error || "Failed to delete category")
        return
      }

      removeLocalCategory(row)
      await fetchTags()
      await fetchCategories()
      toast.success("Category deleted")
      setPendingCategoryDelete(null)
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete category")
    } finally {
      setIsCategoryActionSubmitting(false)
    }
  }

  return (
    <SettingsAccessGuard allowed={canSeeTagInventory} isLoading={settingsRbacLoading}>
    <div className="w-full max-w-none space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Tag Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Centralized source of truth for CubeX and CubeSight tags.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog
            open={isCategoryDialogOpen}
            onOpenChange={(open) => {
              setIsCategoryDialogOpen(open)
              if (!open) setNewCategoryName("")
            }}
          >
            <Button variant="outline" onClick={() => setIsCategoryDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Tag Categories
            </Button>
            <DialogContent className="w-[90vw] max-w-[720px] gap-0 overflow-hidden p-0 sm:max-w-[720px]">
              <DialogHeader className="border-b border-border/60 px-6 pb-3 pt-5">
                <DialogTitle>Tag Categories</DialogTitle>
                <DialogDescription>
                  Manage the category list used by the Create Tag form.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 px-6 py-4">
                <form className="flex flex-col gap-2 sm:flex-row" onSubmit={handleAddCategory}>
                  <Input
                    value={newCategoryName}
                    onChange={(event) => setNewCategoryName(event.target.value)}
                    placeholder="Add category name"
                    className="sm:max-w-sm"
                  />
                  <Button type="submit" className="sm:w-fit">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Category
                  </Button>
                </form>

                <Card className="border border-border/70 bg-muted/[0.18] shadow-sm">
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-4">Category</TableHead>
                          <TableHead>Usage</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isLoadingCategories ? (
                          <TableRow>
                            <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                              <div className="flex items-center justify-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Loading categories...
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : categoryRows.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                              No categories yet. Add one to create tags.
                            </TableCell>
                          </TableRow>
                        ) : (
                          categoryRows.map((row) => {
                            const usageCount = row.tagCount
                            const isEditing = editingCategory?.category.toLowerCase() === row.category.toLowerCase()

                            return (
                              <TableRow key={row.category}>
                                <TableCell className="pl-4 font-medium">
                                  {isEditing ? (
                                    <Input
                                      value={editingCategoryName}
                                      onChange={(event) => setEditingCategoryName(event.target.value)}
                                      className="h-8 max-w-[240px]"
                                    />
                                  ) : (
                                    row.category
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={usageCount > 0 ? "secondary" : "outline"}
                                    className={
                                      usageCount > 0
                                        ? "bg-primary/10 text-primary"
                                        : "border-border/70 bg-muted/30"
                                    }
                                  >
                                    {usageCount === 1 ? "1 tag" : `${usageCount} tags`}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                  {isEditing ? (
                                    <div className="flex justify-end gap-2">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => void handleSaveCategoryEdit()}
                                        disabled={isCategoryActionSubmitting}
                                      >
                                        Save
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleCancelEditCategory}
                                        disabled={isCategoryActionSubmitting}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex justify-end gap-2">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleStartEditCategory(row)}
                                        disabled={isCategoryActionSubmitting}
                                      >
                                        Edit
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => void handleDeleteCategory(row)}
                                        disabled={isCategoryActionSubmitting}
                                      >
                                        Delete
                                      </Button>
                                    </div>
                                  )}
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
            </DialogContent>
          </Dialog>

          <Dialog
            open={pendingCategoryDelete != null}
            onOpenChange={(open) => {
              if (!open) setPendingCategoryDelete(null)
            }}
          >
            <DialogContent className="w-[90vw] max-w-[520px]">
              <DialogHeader>
                <DialogTitle>Delete Tag Category?</DialogTitle>
                <DialogDescription>
                  {pendingCategoryDelete?.message ||
                    "This tag category is assigned to existing tags. Confirm deletion to clear it from those tags."}
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3 text-sm">
                <p className="font-semibold">{pendingCategoryDelete?.category}</p>
                <p className="mt-1 text-muted-foreground">
                  {pendingCategoryDelete?.relatedTagCount === 1
                    ? "This will clear the category from 1 tag."
                    : `This will clear the category from ${pendingCategoryDelete?.relatedTagCount ?? 0} tags.`}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPendingCategoryDelete(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (!pendingCategoryDelete) return
                    void handleDeleteCategory(
                      {
                        category: pendingCategoryDelete.category,
                        tagCount: pendingCategoryDelete.relatedTagCount,
                        isLocal: false,
                      },
                      true,
                    )
                  }}
                  disabled={isCategoryActionSubmitting}
                >
                  {isCategoryActionSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Confirm Delete
                </Button>
              </div>
            </DialogContent>
          </Dialog>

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
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Tag Category
                        </label>
                        <Select value={formCategory} onValueChange={setFormCategory} disabled={formCategoryOptions.length === 0}>
                          <SelectTrigger className="h-9 w-full">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            {formCategoryOptions.map((category) => (
                              <SelectItem key={category} value={category}>
                                {category}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">
                          Create categories from the Tag Categories section before assigning them to tags.
                        </p>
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
                        onValueChange={(value) => {
                          setSelectedPlatform(value as TagPlatform)
                          setFormCategory("")
                        }}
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
                  <Button onClick={handleSaveTag} disabled={isSubmitting || formCategoryOptions.length === 0}>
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

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-card/60 p-4">
        <div className="relative w-full sm:w-[360px] lg:w-[420px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, id, description, category, platform, or status..."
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
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[190px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {categoryOptions.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto text-xs text-muted-foreground">{filteredTags.length} tags</div>
      </div>

      <Card className="border border-border/70 bg-card/70 shadow-sm">
        <CardContent className="overflow-x-auto p-0">
          <Table className="min-w-[1180px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Tag</TableHead>
                <TableHead>Tag ID</TableHead>
                <TableHead>Platform</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="w-[360px]">Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading tags...
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredTags.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    No tags found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTags.map((tag) => {
                  const status = normalizeStatus(tag.status)
                  const isBusy = activeActionTagId === tag.id
                  const category = getTagCategory(tag)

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
                      <TableCell>
                        {category ? (
                          <Badge variant="secondary" className="bg-primary/10 text-primary">
                            {category}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Uncategorized</span>
                        )}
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
    </SettingsAccessGuard>
  )
}
