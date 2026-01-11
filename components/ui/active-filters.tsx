"use client"

import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

interface FilterTag {
  key: string
  label: string
  value: string
  onRemove: () => void
}

interface ActiveFiltersProps {
  filters: FilterTag[]
  onClearAll: () => void
}

export function ActiveFilters({ filters, onClearAll }: ActiveFiltersProps) {
  if (filters.length === 0) return null

  return (
    <Card className="border-border">
      <CardContent className="p-4">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <div
              key={filter.key}
              className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 border border-primary/50 rounded-md"
            >
              <span className="text-xs text-muted-foreground">
                {filter.label}: <span className="font-medium text-foreground">{filter.value}</span>
              </span>
              <button
                onClick={filter.onRemove}
                className="hover:bg-primary/30 rounded p-0.5 transition-colors"
              >
                <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
          ))}
          <Button
            onClick={onClearAll}
            variant="outline"
            className="text-xs h-7 px-3"
          >
            Clear All
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

