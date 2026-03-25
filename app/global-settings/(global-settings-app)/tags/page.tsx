"use client"

import { useMemo, useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePermissions } from "@/hooks/use-permissions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { Download, Plus, Search } from "lucide-react"

type TagRow = {
  id: string
  name: string
  color: string
  scope: "CubeX" | "CubeSight" | "Both"
  category: string
  contexts: string[]
  usage: string
  status: "Active" | "Archived"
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

const tags: TagRow[] = [
  {
    id: "tag-01",
    name: "High Priority",
    color: "#ef4444",
    scope: "Both",
    category: "Business Risk",
    contexts: ["Incidents", "Assets", "Issues"],
    usage: "22 Incidents · 18 Assets",
    status: "Active",
  },
  {
    id: "tag-02",
    name: "Executive Targeted",
    color: "#8b5cf6",
    scope: "CubeX",
    category: "Investigation",
    contexts: ["Incidents", "Takedowns"],
    usage: "8 Incidents",
    status: "Active",
  },
  {
    id: "tag-03",
    name: "Compliance Review",
    color: "#3b82f6",
    scope: "CubeSight",
    category: "Compliance",
    contexts: ["Issues", "Findings"],
    usage: "12 Issues · 6 Findings",
    status: "Active",
  },
  {
    id: "tag-04",
    name: "Legacy System",
    color: "#64748b",
    scope: "CubeSight",
    category: "Technical",
    contexts: ["Assets"],
    usage: "14 Assets",
    status: "Archived",
  },
]

const scopeTone = (scope: TagRow["scope"]) =>
  scope === "Both" ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/40" : "bg-muted/30"

export default function TagInventoryPage() {
  const router = useRouter()
  const { canSeeTagInventory } = usePermissions()
  const [search, setSearch] = useState("")
  const [selectedColor, setSelectedColor] = useState(colorPalette[0]?.value ?? "#ef4444")

  useEffect(() => {
    if (!canSeeTagInventory) {
      router.replace("/global-settings")
    }
  }, [canSeeTagInventory, router])

  const filteredTags = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return tags
    return tags.filter((tag) => {
      return (
        tag.name.toLowerCase().includes(query) ||
        tag.category.toLowerCase().includes(query) ||
        tag.contexts.join(" ").toLowerCase().includes(query)
      )
    })
  }, [search])

  if (!canSeeTagInventory) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Tag Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Manage and standardize tags used across CubeX and CubeSight.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Tag
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Tag</DialogTitle>
                <DialogDescription>
                  Define a governed tag that can be reused across CubeX and CubeSight.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <Card className="border border-border/70 bg-muted/20">
                  <CardHeader>
                    <CardTitle className="text-base">Basic Info</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-[2fr_1fr]">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Tag Name
                      </label>
                      <Input placeholder="e.g. High Priority" />
                      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Description (optional)
                      </label>
                      <Input placeholder="Short description for admins" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Color</label>
                      <div className="grid grid-cols-4 gap-2">
                        {colorPalette.map((color) => (
                          <button
                            key={color.value}
                            type="button"
                            className={cn(
                              "flex h-9 items-center justify-center rounded-lg border border-border/70",
                              selectedColor === color.value && "ring-2 ring-primary/50",
                            )}
                            onClick={() => setSelectedColor(color.value)}
                            title={color.name}
                          >
                            <span className="h-4 w-4 rounded-full" style={{ backgroundColor: color.value }} />
                          </button>
                        ))}
                      </div>
                      <Badge variant="outline" className="border-border/70 bg-muted/30">
                        Preview
                        <span
                          className="ml-2 inline-flex h-2 w-2 rounded-full"
                          style={{ backgroundColor: selectedColor }}
                        />
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border/70 bg-muted/20">
                  <CardHeader>
                    <CardTitle className="text-base">Scope & Products</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2">
                    {["CubeX", "CubeSight"].map((scope) => (
                      <label key={scope} className="flex items-center gap-3 rounded-lg border border-border/70 bg-card/60 p-3">
                        <Checkbox defaultChecked />
                        <div>
                          <p className="text-sm font-semibold">{scope}</p>
                          <p className="text-xs text-muted-foreground">Apply tag to {scope} surfaces.</p>
                        </div>
                      </label>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border border-border/70 bg-muted/20">
                  <CardHeader>
                    <CardTitle className="text-base">Usage Context</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">CubeX Contexts</p>
                      {["Incidents", "Cases", "Takedown Requests", "Investigations"].map((context) => (
                        <label key={context} className="flex items-center gap-3 rounded-lg border border-border/70 bg-card/60 p-3">
                          <Checkbox defaultChecked />
                          <span className="text-sm">{context}</span>
                        </label>
                      ))}
                    </div>
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">CubeSight Contexts</p>
                      {["Assets", "Issues", "Findings"].map((context) => (
                        <label key={context} className="flex items-center gap-3 rounded-lg border border-border/70 bg-card/60 p-3">
                          <Checkbox defaultChecked />
                          <span className="text-sm">{context}</span>
                        </label>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="border border-border/70 bg-muted/20">
                    <CardHeader>
                      <CardTitle className="text-base">Category</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Select defaultValue="Business Risk">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            "Threat Classification",
                            "Operational",
                            "Business Risk",
                            "Compliance",
                            "Custom",
                          ].map((category) => (
                            <SelectItem key={category} value={category}>
                              {category}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </CardContent>
                  </Card>
                  <Card className="border border-border/70 bg-muted/20">
                    <CardHeader>
                      <CardTitle className="text-base">Status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Select defaultValue="Active">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["Active", "Archived"].map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </CardContent>
                  </Card>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline">Cancel</Button>
                  <Button>Save Tag</Button>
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

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-card/60 p-4">
        <div className="relative w-full max-w-lg">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tags, categories, or usage context..."
            className="pl-9"
          />
        </div>
        <div className="text-xs text-muted-foreground">{filteredTags.length} tags</div>
      </div>

      <Card className="border border-border/70 bg-card/70 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tag</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Used In</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTags.map((tag) => (
                <TableRow key={tag.id} className="text-sm">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color }} />
                      <span className="font-semibold text-foreground">{tag.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("border border-border/70", scopeTone(tag.scope))}>
                      {tag.scope}
                    </Badge>
                  </TableCell>
                  <TableCell>{tag.category}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {tag.contexts.map((context) => (
                        <Badge key={context} variant="outline">
                          {context}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="border border-border/70 bg-muted/30">
                      {tag.usage}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn(
                        "border border-border/70",
                        tag.status === "Active"
                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/40"
                          : "bg-muted/40 text-muted-foreground",
                      )}
                    >
                      {tag.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm">
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm">
                        Archive
                      </Button>
                      <Button variant="ghost" size="sm">
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
