"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getFindingConfig } from "../config/finding-config"
import { severityMap } from "../utils/finding-helpers"

export type WorkspaceSection = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  description: string
  subsections: string[]
}

type FindingFormDialogProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  isEditing: boolean
  formSection: string
  formSubsection: string
  formUrl: string
  formTags: string
  formSeverity: string
  formOrganizationId: string | null
  availableOrganizations: Array<{ id: string; name: string }>
  workspaceSections: WorkspaceSection[]
  onSectionChange: (section: string) => void
  onSubsectionChange: (subsection: string) => void
  onUrlChange: (url: string) => void
  onTagsChange: (tags: string) => void
  onSeverityChange: (severity: string) => void
  onOrganizationChange: (orgId: string) => void
  onSubmit: () => void
  onCancel: () => void
  isSubmitting: boolean
}

export function FindingFormDialog({
  isOpen,
  onOpenChange,
  isEditing,
  formSection,
  formSubsection,
  formUrl,
  formTags,
  formSeverity,
  formOrganizationId,
  availableOrganizations,
  workspaceSections,
  onSectionChange,
  onSubsectionChange,
  onUrlChange,
  onTagsChange,
  onSeverityChange,
  onOrganizationChange,
  onSubmit,
  onCancel,
  isSubmitting,
}: FindingFormDialogProps) {
  const getSubsectionsForForm = (sectionLabel: string) => {
    const section = workspaceSections.find((item) => item.label === sectionLabel)
    if (!section || section.subsections.length === 0) {
      return [sectionLabel]
    }
    return section.subsections
  }

  const config = getFindingConfig(formSection, formSubsection)
  const urlField = config?.fields.url
  const urlLabel = urlField?.label || (formSection === "Email Fraud" ? "Email Address" : "URL / Asset")
  const urlPlaceholder =
    formSection === "Email Fraud" ? "example@email.com" : "https://example.com"

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Finding" : "Create Manual Finding"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the finding information."
              : "Add a new finding to the workspace section of your choice."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Section</p>
            <Select
              value={formSection}
              onValueChange={(value) => {
                onSectionChange(value)
                const subsectionOptions = getSubsectionsForForm(value)
                onSubsectionChange(subsectionOptions[0])
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select section" />
              </SelectTrigger>
              <SelectContent>
                {workspaceSections.map((section) => (
                  <SelectItem key={section.label} value={section.label}>
                    {section.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subsection</p>
            <Select value={formSubsection} onValueChange={onSubsectionChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select subsection" />
              </SelectTrigger>
              <SelectContent>
                {getSubsectionsForForm(formSection).map((subsection) => (
                  <SelectItem key={subsection} value={subsection}>
                    {subsection}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
            <Select
              value={formOrganizationId || ""}
              onValueChange={onOrganizationChange}
              disabled={isEditing}
            >
              <SelectTrigger className={isEditing ? "opacity-50 cursor-not-allowed" : ""}>
                <SelectValue placeholder="Select organization" />
              </SelectTrigger>
              <SelectContent>
                {availableOrganizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{urlLabel}</p>
            <Input
              placeholder={urlPlaceholder}
              value={formUrl}
              onChange={(e) => onUrlChange(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
            <Select value={formSeverity} onValueChange={onSeverityChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select severity" />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(severityMap).map((severity) => (
                  <SelectItem key={severity} value={severity}>
                    {severity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
            <Input
              placeholder="login, brand, phishing"
              value={formTags}
              onChange={(e) => onTagsChange(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onSubmit} disabled={isSubmitting}>
            {isSubmitting
              ? isEditing
                ? "Updating..."
                : "Creating..."
              : isEditing
                ? "Update finding"
                : "Create finding"}
          </Button>
          <Button variant="outline" className="bg-transparent" onClick={onCancel}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
