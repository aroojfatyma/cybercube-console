"use client"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export type IdentifierSection = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  description: string
  subsections: string[]
}

type IdentifiersSidebarProps = {
  sections: IdentifierSection[]
  activeSection: string
  onSectionChange: (section: string) => void
  sectionStatusByLabel?: Record<string, "Active" | "Paused">
}

export function IdentifiersSidebar({
  sections,
  activeSection,
  onSectionChange,
  sectionStatusByLabel = {},
}: IdentifiersSidebarProps) {
  return (
    <Card className="h-fit w-fit">
      <CardContent className="space-y-1 p-1.5">
        {sections.map((section) => {
          const Icon = section.icon
          const isActive = section.label === activeSection
          const status = sectionStatusByLabel[section.label]
          const showDot = status != null
          return (
            <button
              key={section.label}
              type="button"
              onClick={() => onSectionChange(section.label)}
              aria-label={section.label}
              className={cn(
                "relative flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-1.5 py-2 text-center transition hover:bg-muted/40",
                isActive && "border-primary/40 bg-primary/10 text-primary",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs leading-tight max-w-[80px] break-words text-center" title={section.label}>
                {section.label}
              </span>
              {showDot && (
                <span
                  className={cn(
                    "absolute right-1.5 top-1.5 h-2 w-2 shrink-0 rounded-full",
                    status === "Active" ? "bg-emerald-500" : "bg-red-500",
                  )}
                  aria-hidden
                />
              )}
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}
