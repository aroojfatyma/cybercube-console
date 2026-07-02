"use client"

import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type LeakExportScope = "current_view" | "full_dataset"

type ExportCategoryOption = {
  value: string
  label: string
}

interface LeaksExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  exportScope: LeakExportScope
  onExportScopeChange: (scope: LeakExportScope) => void
  onConfirm: () => void
  isExporting: boolean
  categoryOptions?: ExportCategoryOption[]
  selectedCategoryValues?: string[]
  onSelectedCategoryValuesChange?: (values: string[]) => void
  exportKind?: string
  onExportKindChange?: (value: string) => void
  exportKindOptions?: ExportCategoryOption[]
  exportScopeOptions?: ExportCategoryOption[]
}

export function LeaksExportDialog({
  open,
  onOpenChange,
  title,
  description,
  exportScope,
  onExportScopeChange,
  onConfirm,
  isExporting,
  categoryOptions,
  selectedCategoryValues,
  onSelectedCategoryValuesChange,
  exportKind,
  onExportKindChange,
  exportKindOptions,
  exportScopeOptions,
}: LeaksExportDialogProps) {
  const hasCategorySelector =
    !!categoryOptions &&
    categoryOptions.length > 0 &&
    !!selectedCategoryValues &&
    !!onSelectedCategoryValuesChange
  const allSelected =
    hasCategorySelector && selectedCategoryValues.length === categoryOptions.length
  const hasExportKindSelector =
    !!exportKind &&
    !!onExportKindChange &&
    !!exportKindOptions &&
    exportKindOptions.length > 0
  const effectiveExportScopeOptions = exportScopeOptions ?? [
    { value: "current_view", label: "Current view" },
    { value: "full_dataset", label: "Full filtered dataset" },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {hasExportKindSelector && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Export type</p>
              <Select value={exportKind} onValueChange={onExportKindChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {exportKindOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {hasCategorySelector && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Category</p>
              <div className="space-y-2 rounded-md border p-3">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => {
                      onSelectedCategoryValuesChange(
                        checked ? categoryOptions.map((option) => option.value) : []
                      )
                    }}
                  />
                  <span>Select all</span>
                </label>
                <div className="space-y-2">
                  {categoryOptions.map((option) => (
                    <label key={option.value} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedCategoryValues.includes(option.value)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            onSelectedCategoryValuesChange([
                              ...selectedCategoryValues,
                              option.value,
                            ])
                            return
                          }

                          onSelectedCategoryValuesChange(
                            selectedCategoryValues.filter((value) => value !== option.value)
                          )
                        }}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium">Export scope</p>
            <Select value={exportScope} onValueChange={(value) => onExportScopeChange(value as LeakExportScope)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {effectiveExportScopeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Current view exports only the rows currently shown. Full filtered dataset exports all rows matching the active scope and filters.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isExporting}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isExporting || (hasCategorySelector && selectedCategoryValues.length === 0)}
          >
            {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Export
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
