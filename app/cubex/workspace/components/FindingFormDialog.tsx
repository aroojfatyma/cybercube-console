"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getFindingConfig } from "../config/finding-config"
import { severityMap, statusOptions, apiToStatusMap } from "../utils/finding-helpers"
import { extractDomainFromUrl, normalizeUrl } from "../utils/finding-transformers"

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
  formStatus: string
  formOrganizationId: string | null
  availableOrganizations: Array<{ id: string; name: string }>
  workspaceSections: WorkspaceSection[]
  onSectionChange: (section: string) => void
  onSubsectionChange: (subsection: string) => void
  onUrlChange: (url: string) => void
  onTagsChange: (tags: string) => void
  onSeverityChange: (severity: string) => void
  onStatusChange: (status: string) => void
  onOrganizationChange: (orgId: string) => void
  onSubmit: () => void
  onCancel: () => void
  isSubmitting: boolean
  findings?: any[] // Findings array for duplicate checking (for all sections)
  editingFinding?: any | null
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
  formStatus,
  formOrganizationId,
  availableOrganizations,
  workspaceSections,
  onSectionChange,
  onSubsectionChange,
  onUrlChange,
  onTagsChange,
  onSeverityChange,
  onStatusChange,
  onOrganizationChange,
  onSubmit,
  onCancel,
  isSubmitting,
  findings = [], // Findings array passed from parent (for all sections)
  editingFinding = null,
}: FindingFormDialogProps) {
  const [urlTouched, setUrlTouched] = useState(false)
  const [urlError, setUrlError] = useState<string | null>(null)

  // Reset validation state when dialog opens/closes or section changes
  useEffect(() => {
    setUrlTouched(false)
    setUrlError(null)
  }, [isOpen, formSection, formSubsection])

  // Update status default when section/subsection changes (only in create mode)
  useEffect(() => {
    if (isOpen && !isEditing) {
      const config = getFindingConfig(formSection, formSubsection)
      const apiStatus = config?.defaultValues?.status || "MONITOR"
      const uiStatus = apiToStatusMap[apiStatus] || "Monitoring"
      // Only update if current status is different (prevents resetting user selection)
      if (formStatus !== uiStatus) {
        onStatusChange(uiStatus)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, formSection, formSubsection, isEditing])

  const getSubsectionsForForm = (sectionLabel: string) => {
    const section = workspaceSections.find((item) => item.label === sectionLabel)
    if (!section || section.subsections.length === 0) {
      return [sectionLabel]
    }
    return section.subsections
  }

  const config = getFindingConfig(formSection, formSubsection)
  const urlField = config?.fields.url
  const urlLabel = urlField?.label || 
    (formSection === "Email Fraud" ? "Email Address" : 
     formSection === "Domain Watch" ? "Domain" : 
     "URL / Asset")
  const urlPlaceholder = useMemo(() => {
    if (formSection === "Email Fraud") {
      return "example@email.com"
    }
    if (config?.supportsBulkAdd) {
      return isEditing 
        ? (formSection === "Domain Watch" ? "example.com" : "https://example.com")
        : (formSection === "Domain Watch" 
          ? "example.com\nExample2.com\nExample3.com (one per line for bulk)"
          : "https://example.com\nhttps://example2.com\nhttps://example3.com (one per line for bulk)")
    }
    return "https://example.com"
  }, [formSection, config?.supportsBulkAdd, isEditing])

  // Helper function to extract and normalize finding ID
  const getEditingFindingId = (): string | null => {
    if (!editingFinding) return null
    return editingFinding?.findingId?.replace("FND-", "") || editingFinding?.id?.replace("FND-", "") || editingFinding?.id || null
  }

  // Helper function to normalize finding ID for comparison
  const normalizeFindingId = (finding: any): string | null => {
    if (!finding) return null
    const findingId = finding.findingId?.replace("FND-", "") || finding.id?.replace("FND-", "") || finding.id
    return findingId ? String(findingId) : null
  }

  // Parse newline-separated domains
  const parseDomains = (value: string): string[] => {
    if (!value.trim()) return []
    return value
      .split("\n")
      .map((d) => d.trim())
      .filter((d) => d.length > 0)
  }

  // Validate URL field (single URL/domain)
  const validateUrl = (value: string) => {
    if (!urlField?.validate) return null
    
    if (urlField.required && !value.trim()) {
      return "This field is required"
    }
    
    if (value.trim() && !urlField.validate(value)) {
      if (formSection === "Domain Watch") {
        return "Please enter a valid domain (e.g., example.com)"
      }
      if (formSection === "Email Fraud") {
        return "Please enter a valid email address"
      }
      // For URL fields, provide a clear error message
      return "Please enter a valid URL (e.g., example.com or https://example.com)"
    }
    
    return null
  }

  // Validate multiple domains (for bulk add)
  const validateMultipleDomains = (domains: string[]): string[] => {
    const errors: string[] = []
    
    domains.forEach((domain) => {
      const error = validateUrl(domain)
      if (error) {
        errors.push(`${domain}: ${error}`)
      }
    })
    
    return errors
  }

  // Handle URL blur
  const handleUrlBlur = () => {
    setUrlTouched(true)
    
    // Check if bulk add (newline-separated) - based on config and not in edit mode
    const isBulkAdd = !isEditing && config?.supportsBulkAdd && formUrl.includes("\n")
    
    if (isBulkAdd) {
      // Parse domains
      const domains = parseDomains(formUrl)
      
      if (domains.length === 0) {
        setUrlError("Please enter at least one domain")
        return
      }

      // Validate all domains
      const formatErrors = validateMultipleDomains(domains)
      
      // Check duplicates for all domains
      const duplicateErrors = checkDuplicateDomains(domains)
      
      // Combine all errors
      const allErrors = [...formatErrors, ...duplicateErrors]
      
      if (allErrors.length > 0) {
        setUrlError(allErrors.join(". "))
      } else {
        setUrlError(null)
      }
    } else {
      // Single domain validation (existing logic)
      const formatError = validateUrl(formUrl)
      if (formatError) {
        setUrlError(formatError)
        return
      }

      const duplicateError = checkDuplicateDomain(formUrl)
      if (duplicateError) {
        setUrlError(duplicateError)
        return
      }

      setUrlError(null)
    }
  }

  // Handle URL change
  const handleUrlChange = (value: string) => {
    onUrlChange(value)
    // Clear error when user starts typing again
    if (urlError) {
      setUrlError(null)
    }
  }

  // Check for duplicate domain (single domain) - works for all sections
  const checkDuplicateDomain = (value: string): string | null => {
    if (!config || !value.trim() || !formOrganizationId) {
      return null
    }

    const urlField = config?.fields.url

    if (urlField?.transform) {
      // Extract domain from form input
      const newDomain = urlField.transform(value)

      if (newDomain) {
        // Get the ID of the finding being edited (if any)
        const editingFindingId = getEditingFindingId()

        // Check if this domain/URL/email already exists for the selected organization
        const duplicate = findings.find((finding: any) => {
          // Skip the finding being edited
          if (isEditing && editingFindingId) {
            const findingId = normalizeFindingId(finding)
            if (findingId && editingFindingId && findingId === editingFindingId) {
              return false
            }
          }

          // Check if finding belongs to the selected organization
          const findingOrgId = finding.organization?.id || finding.organizationId
          if (findingOrgId !== formOrganizationId) {
            return false
          }

          // Check if finding is in the same subsection (normalize subsection for comparison)
          // For sections without subsections, subsection might be empty string or section label
          const normalizedFormSubsection = formSubsection === formSection ? "" : (formSubsection || "")
          const normalizedFindingSubsection = finding.subsection === finding.section ? "" : (finding.subsection || "")
          if (normalizedFormSubsection !== normalizedFindingSubsection) {
            return false // Different subsection, not a duplicate
          }

          // Extract value from finding based on section type
          let existingValue: string | null = null
          if (formSection === "Domain Watch") {
            existingValue = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
          } else if (formSection === "Email Fraud") {
            existingValue = finding.emailAddress || finding.url || null
          } else {
            // For URL-based sections, normalize and extract domain for comparison (ignore protocol)
            if (finding.url) {
              const normalizedExisting = normalizeUrl(finding.url)
              const existingDomain = extractDomainFromUrl(normalizedExisting)
              existingValue = existingDomain || normalizedExisting
            } else {
              existingValue = null
            }
          }

          // Normalize newDomain for comparison (extract domain if it's a URL)
          let normalizedNewDomain = newDomain
          if (formSection !== "Domain Watch" && formSection !== "Email Fraud") {
            // For URL sections, extract domain for comparison
            const normalizedNew = normalizeUrl(newDomain)
            const extractedDomain = extractDomainFromUrl(normalizedNew)
            normalizedNewDomain = extractedDomain || normalizedNew
          }

          // Compare values (case-insensitive)
          return existingValue && existingValue.toLowerCase() === normalizedNewDomain.toLowerCase()
        })

        if (duplicate) {
          const fieldLabel = formSection === "Email Fraud" ? "email address" : formSection === "Domain Watch" ? "domain" : "URL"
          return `${newDomain} is already added for this organization`
        }
      }
    }

    return null
  }

  // Check for duplicate domains (multiple domains) - works for all sections
  const checkDuplicateDomains = (domains: string[]): string[] => {
    if (!config?.supportsBulkAdd || !formOrganizationId) {
      return []
    }

    const urlField = config?.fields.url
    const errors: string[] = []

    if (urlField?.transform) {
      // Get the ID of the finding being edited (if any)
      const editingFindingId = getEditingFindingId()

      // First, check for duplicates within the input itself
      const normalizedDomains = domains
        .map((domain) => urlField.transform(domain))
        .filter((domain): domain is string => domain !== null && domain !== undefined)
      
      const seenInInput = new Map<string, number>() // Track lowercase domain -> first occurrence index
      const duplicatesInInput = new Set<string>() // Track lowercase domains that are duplicates
      
      normalizedDomains.forEach((domain, index) => {
        const lowerDomain = domain.toLowerCase()
        if (seenInInput.has(lowerDomain)) {
          // This is a duplicate - mark it
          duplicatesInInput.add(lowerDomain)
        } else {
          // First time seeing this domain
          seenInInput.set(lowerDomain, index)
        }
      })
      
      // Add errors for duplicates within input (only once per duplicate domain)
      duplicatesInInput.forEach((lowerDomain) => {
        const firstIndex = seenInInput.get(lowerDomain)
        if (firstIndex !== undefined) {
          errors.push(`${normalizedDomains[firstIndex]} appears multiple times in your input`)
        }
      })

      // Then check against existing findings
      domains.forEach((domain) => {
        const newDomain = urlField.transform(domain)

        if (newDomain) {
          const lowerNewDomain = newDomain.toLowerCase()
          // Skip if this domain is a duplicate within input
          if (duplicatesInInput.has(lowerNewDomain)) {
            return
          }

          const duplicate = findings.find((finding: any) => {
            // Skip the finding being edited
            if (isEditing && editingFindingId) {
              const findingId = normalizeFindingId(finding)
              if (findingId && editingFindingId && findingId === editingFindingId) {
                return false
              }
            }

            const findingOrgId = finding.organization?.id || finding.organizationId
            if (findingOrgId !== formOrganizationId) {
              return false
            }

            // Check if finding is in the same subsection (normalize subsection for comparison)
            // For sections without subsections, subsection might be empty string or section label
            const normalizedFormSubsection = formSubsection === formSection ? "" : (formSubsection || "")
            const normalizedFindingSubsection = finding.subsection === finding.section ? "" : (finding.subsection || "")
            if (normalizedFormSubsection !== normalizedFindingSubsection) {
              return false // Different subsection, not a duplicate
            }

            // Extract value from finding based on section type
            let existingValue: string | null = null
            if (formSection === "Domain Watch") {
              existingValue = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
            } else if (formSection === "Email Fraud") {
              existingValue = finding.emailAddress || finding.url || null
            } else {
              // For URL-based sections, normalize and extract domain for comparison (ignore protocol)
              if (finding.url) {
                const normalizedExisting = normalizeUrl(finding.url)
                const existingDomain = extractDomainFromUrl(normalizedExisting)
                existingValue = existingDomain || normalizedExisting
              } else {
                existingValue = null
              }
            }
            
            // Normalize newDomain for comparison (extract domain if it's a URL)
            let normalizedNewDomain = newDomain
            if (formSection !== "Domain Watch" && formSection !== "Email Fraud") {
              // For URL sections, extract domain for comparison
              const normalizedNew = normalizeUrl(newDomain)
              const extractedDomain = extractDomainFromUrl(normalizedNew)
              normalizedNewDomain = extractedDomain || normalizedNew
            }
            
            return existingValue && existingValue.toLowerCase() === normalizedNewDomain.toLowerCase()
          })

          if (duplicate) {
            errors.push(`${newDomain} is already added for this organization`)
          }
        }
      })
    }

    return errors
  }

  // Handle form submit with validation
  const handleSubmit = () => {
    setUrlTouched(true)
    
    // Check if bulk add (newline-separated) - based on config and not in edit mode
    const isBulkAdd = !isEditing && config?.supportsBulkAdd && formUrl.includes("\n")
    
    if (isBulkAdd) {
      // Parse domains
      const domains = parseDomains(formUrl)
      
      if (domains.length === 0) {
        setUrlError("Please enter at least one domain")
        return
      }

      // Validate all domains
      const formatErrors = validateMultipleDomains(domains)
      
      // Check duplicates for all domains
      const duplicateErrors = checkDuplicateDomains(domains)
      
      // Combine all errors
      const allErrors = [...formatErrors, ...duplicateErrors]
      
      if (allErrors.length > 0) {
        setUrlError(allErrors.join(". "))
        return
      }
      
      // All valid - proceed with bulk creation
      onSubmit()
    } else {
      // Single domain validation (existing logic)
      const formatError = validateUrl(formUrl)
      if (formatError) {
        setUrlError(formatError)
        return
      }

      const duplicateError = checkDuplicateDomain(formUrl)
      if (duplicateError) {
        setUrlError(duplicateError)
        return
      }

      onSubmit()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Finding" : "Create Manual Finding"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the finding information."
              : "Add a new finding to the workspace section of your choice."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
          {/* Row 1: Section, Subsection, Organization */}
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
              <SelectTrigger className="w-full">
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
              <SelectTrigger className="w-full">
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
              <SelectTrigger className={`w-full ${isEditing ? "opacity-50 cursor-not-allowed" : ""}`}>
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
          {/* Row 2: URL/Asset (full width) */}
          <div className="space-y-2 md:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{urlLabel}</p>
            {isEditing ? (
              <Input
                placeholder={urlPlaceholder}
                value={formUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                onBlur={handleUrlBlur}
                className={urlTouched && urlError ? "border-red-500 focus-visible:ring-red-500" : ""}
              />
            ) : (
              <Textarea
                placeholder={urlPlaceholder}
                value={formUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                onBlur={handleUrlBlur}
                className={urlTouched && urlError ? "border-red-500 focus-visible:ring-red-500" : ""}
                rows={5}
              />
            )}
            {urlTouched && urlError && (
              <p className="text-xs text-red-500">{urlError}</p>
            )}
          </div>
          {/* Row 3: Severity, Status, Tags */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
            <Select value={formSeverity} onValueChange={onSeverityChange}>
              <SelectTrigger className="w-full">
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
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
            {(() => {
              // Only disable if the finding was already Approved when editing started
              const originalStatus = editingFinding?.status
              const wasApproved = isEditing && (originalStatus === "Approved" || originalStatus === "APPROVED")
              
              if (wasApproved) {
                return (
                  <Select value="Approved" disabled>
                    <SelectTrigger className="opacity-50 cursor-not-allowed w-full">
                      <SelectValue>Approved</SelectValue>
                    </SelectTrigger>
                  </Select>
                )
              }
              
              return (
                <Select value={formStatus} onValueChange={onStatusChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            })()}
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
          <Button onClick={handleSubmit} disabled={isSubmitting}>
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
