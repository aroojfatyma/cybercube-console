"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export type WorkspaceSection = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  description: string
  subsections: string[]
}

type WorkspaceSidebarProps = {
  sections: WorkspaceSection[]
  activeSection: string
  onSectionChange: (section: string) => void
}

export function WorkspaceSidebar({
  sections,
  activeSection,
  onSectionChange,
}: WorkspaceSidebarProps) {
  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="text-base">Workspace Sections</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {sections.map((section) => {
          const Icon = section.icon
          const isActive = section.label === activeSection
          return (
            <button
              key={section.label}
              type="button"
              onClick={() => onSectionChange(section.label)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg border border-transparent px-2 py-2 text-left text-sm transition hover:bg-muted/40",
                isActive && "border-primary/40 bg-primary/10 text-primary",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{section.label}</span>
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}
