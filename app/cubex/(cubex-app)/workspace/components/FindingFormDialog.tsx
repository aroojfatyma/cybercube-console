"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { getFindingConfig } from "../config/finding-config"
import { severityMap, statusOptions, apiToStatusMap } from "../utils/finding-helpers"
import { extractDomainFromUrl, normalizeUrl } from "../utils/finding-transformers"
import { isValidEmail, isValidUrl } from "../utils/finding-validators"
import { DEFAULT_REPORTED_BY, REPORTED_BY_OPTIONS } from "../utils/reported-by"
import { Plus, X } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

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
  formEmail?: string | null // For Exposed Emails editing
  formTags: string
  formSeverity: string
  formStatus: string
  formReportedBy?: string
  tagOptions?: string[]
  getTagColor?: (tag: string) => string | undefined
  isLoadingTagOptions?: boolean
  formOrganizationId: string | null
  availableOrganizations: Array<{ id: string; name: string }>
  workspaceSections: WorkspaceSection[]
  onSectionChange: (section: string) => void
  onSubsectionChange: (subsection: string) => void
  onUrlChange: (url: string) => void
  onEmailChange?: (email: string) => void // For Exposed Emails
  onTagsChange: (tags: string) => void
  onSeverityChange: (severity: string) => void
  onStatusChange: (status: string) => void
  onReportedByChange?: (reportedBy: string) => void
  onOrganizationChange: (orgId: string) => void
  onSubmit: (exposedEmailRows?: Array<{ url: string; email: string }>) => void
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
  formEmail = null,
  formTags,
  formSeverity,
  formStatus,
  formReportedBy = DEFAULT_REPORTED_BY,
  tagOptions = [],
  getTagColor,
  isLoadingTagOptions = false,
  formOrganizationId,
  availableOrganizations,
  workspaceSections,
  onSectionChange,
  onSubsectionChange,
  onUrlChange,
  onEmailChange,
  onTagsChange,
  onSeverityChange,
  onStatusChange,
  onReportedByChange,
  onOrganizationChange,
  onSubmit,
  onCancel,
  isSubmitting,
  findings = [], // Findings array passed from parent (for all sections)
  editingFinding = null,
}: FindingFormDialogProps) {
  const [urlTouched, setUrlTouched] = useState(false)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [tagsTouched, setTagsTouched] = useState(false)
  const [tagsError, setTagsError] = useState<string | null>(null)
  
  // State for Exposed Emails rows (for bulk add)
  type ExposedEmailRow = { id: string; url: string; email: string }
  const [exposedEmailRows, setExposedEmailRows] = useState<ExposedEmailRow[]>([])
  const [rowErrors, setRowErrors] = useState<Record<string, { url?: string; email?: string }>>({})

  // Reset validation state when dialog opens/closes or section changes
  useEffect(() => {
    setUrlTouched(false)
    setUrlError(null)
    setTagsTouched(false)
    setTagsError(null)
    setRowErrors({})
    
    // Initialize Exposed Emails rows
    if (formSubsection === "Exposed Emails") {
      if (isEditing) {
        // For editing, start with one row
        setExposedEmailRows([{ id: "1", url: formUrl || "", email: formEmail || "" }])
      } else {
        // For creating, start with one empty row
        setExposedEmailRows([{ id: "1", url: "", email: "" }])
      }
    } else {
      setExposedEmailRows([])
    }
  }, [isOpen, formSection, formSubsection, isEditing, formUrl, formEmail])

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

  const selectedTagValues = useMemo(
    () =>
      formTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0),
    [formTags],
  )

  const handleTagsChange = (values: string[]) => {
    onTagsChange(values.join(", "))
    if (tagsError) {
      setTagsError(null)
    }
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
    if (isEditing) {
      return formSection === "Domain Watch" ? "example.com" : "https://example.com"
    }
    if (config?.supportsBulkAdd) {
      // Bulk add placeholders
      if (formSubsection === "Exposed Emails") {
        return "example.com, user@example.com"
      }
      if (formSubsection === "Clone Site") {
        return "example.com, 85\nexample.com\nclone-site.com, 92"
      }
      if (formSection === "Domain Watch") {
        return "example.com\nExample2.com\nExample3.com (one per line for bulk)"
      }
      return "https://example.com\nhttps://example2.com\nhttps://example3.com (one per line for bulk)"
    }
    // Single record placeholders
    if (formSubsection === "Exposed Emails") {
      return "example.com, user@example.com"
    }
    if (formSubsection === "Clone Site") {
      return "example.com, 85 (similarity % optional, 0-100)"
    }
    return "https://example.com"
  }, [formSection, formSubsection, config?.supportsBulkAdd, isEditing])
  
  // Get label with optional field info
  const urlLabelWithOptional = useMemo(() => {
    if (formSubsection === "Exposed Emails") {
      return "URL, Email (example.com, user@example.com)"
    }
    if (formSubsection === "Clone Site") {
      return "URL (required), Similarity % (optional, 0-100)"
    }
    return urlLabel
  }, [formSubsection, urlLabel])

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

  // Parse newline-separated domains/URLs
  const parseDomains = (value: string): string[] => {
    if (!value.trim()) return []
    return value
      .split("\n")
      .map((d) => d.trim())
      .filter((d) => d.length > 0)
  }
  
  // Parse line for Exposed Emails or Clone Site (comma-separated)
  const parseLineWithOptional = (line: string): { url: string; optionalValue: string | null } => {
    const trimmed = line.trim()
    if (!trimmed) return { url: "", optionalValue: null }
    
    // Split by comma
    const parts = trimmed.split(",").map(p => p.trim()).filter(p => p.length > 0)
    
    if (parts.length === 0) {
      return { url: "", optionalValue: null }
    }
    if (parts.length === 1) {
      return { url: parts[0], optionalValue: null }
    }
    // If more than 2 parts, only use first two (ignore extra commas)
    return { url: parts[0], optionalValue: parts[1] || null }
  }

  // Validate URL value only (without comma-separated parsing)
  const validateUrlValue = (urlValue: string): string | null => {
    if (!urlField?.validate) return null
    
    if (urlField.required && !urlValue.trim()) {
      return "This field is required"
    }
    
    if (urlValue.trim() && !urlField.validate(urlValue)) {
      if (formSection === "Domain Watch") {
        return "Please enter a valid domain (e.g., example.com or *.example.com)"
      }
      if (formSection === "Email Fraud") {
        return "Please enter a valid email address"
      }
      return "Please enter a valid URL (e.g., example.com or https://example.com)"
    }
    
    return null
  }
  
  // Validate URL field (single URL/domain, may include comma-separated optional field)
  const validateUrl = (value: string) => {
    // For Exposed Emails and Clone Site, parse comma-separated format
    if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
      const parsed = parseLineWithOptional(value)
      
      if (!parsed.url.trim()) {
        return "URL is required"
      }
      
      // Validate URL
      const urlError = validateUrlValue(parsed.url)
      if (urlError) {
        return urlError
      }
      
      // Validate email for Exposed Emails (required)
      if (formSubsection === "Exposed Emails") {
        if (!parsed.optionalValue || !parsed.optionalValue.trim()) {
          return "Email is required (format: url, email@example.com)"
        }
        if (!isValidEmail(parsed.optionalValue)) {
          return `Invalid email format: ${parsed.optionalValue}`
        }
      } else if (formSubsection === "Clone Site") {
        // Validate optional similarity if provided
        if (parsed.optionalValue) {
          const similarity = parseFloat(parsed.optionalValue)
          if (isNaN(similarity) || similarity < 0 || similarity > 100) {
            return `Similarity must be a number between 0-100 (found: ${parsed.optionalValue})`
          }
        }
      }
      
      return null
    }
    
    // Regular validation for other sections
    return validateUrlValue(value)
  }

  // Validate multiple domains/URLs (for bulk add)
  const validateMultipleDomains = (domains: string[]): string[] => {
    const errors: string[] = []
    
    domains.forEach((domain, index) => {
      // Check if this is Exposed Emails or Clone Site (comma-separated format)
      if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
        const parsed = parseLineWithOptional(domain)
        
        // Validate URL (required)
        if (!parsed.url.trim()) {
          errors.push(`Line ${index + 1}: URL is required`)
          return
        }
        
        const urlError = validateUrlValue(parsed.url)
        if (urlError) {
          errors.push(`Line ${index + 1}: ${urlError}`)
          return
        }
        
        // Validate email for Exposed Emails (required)
        if (formSubsection === "Exposed Emails") {
          if (!parsed.optionalValue || !parsed.optionalValue.trim()) {
            errors.push(`Line ${index + 1}: Email is required (format: url, email@example.com)`)
          } else if (!isValidEmail(parsed.optionalValue)) {
            errors.push(`Line ${index + 1}: Invalid email format (${parsed.optionalValue})`)
          }
        } else if (formSubsection === "Clone Site") {
          // Validate optional similarity if provided
          if (parsed.optionalValue) {
            const similarity = parseFloat(parsed.optionalValue)
            if (isNaN(similarity) || similarity < 0 || similarity > 100) {
              errors.push(`Line ${index + 1}: Similarity must be a number between 0-100 (found: ${parsed.optionalValue})`)
            }
          }
        }
      } else {
        // Regular validation for other sections
        const error = validateUrl(domain)
        if (error) {
          errors.push(`Line ${index + 1}: ${error}`)
        }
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
  
  // Handle Exposed Emails row changes
  const handleExposedEmailRowChange = (id: string, field: "url" | "email", value: string) => {
    setExposedEmailRows(prev => prev.map(row => 
      row.id === id ? { ...row, [field]: value } : row
    ))
    // Clear error for this row/field
    setRowErrors(prev => {
      const newErrors = { ...prev }
      if (newErrors[id]) {
        delete newErrors[id][field]
        if (Object.keys(newErrors[id]).length === 0) {
          delete newErrors[id]
        }
      }
      return newErrors
    })
  }
  
  // Add new Exposed Emails row
  const handleAddExposedEmailRow = () => {
    const newId = String(Date.now())
    setExposedEmailRows(prev => [...prev, { id: newId, url: "", email: "" }])
  }
  
  // Remove Exposed Emails row
  const handleRemoveExposedEmailRow = (id: string) => {
    setExposedEmailRows(prev => prev.filter(row => row.id !== id))
    setRowErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[id]
      return newErrors
    })
  }
  
  // Validate Exposed Emails rows
  const validateExposedEmailRows = (): boolean => {
    const errors: Record<string, { url?: string; email?: string }> = {}
    let hasErrors = false
    
    exposedEmailRows.forEach((row) => {
      const rowErrors: { url?: string; email?: string } = {}
      
      // Validate URL
      if (!row.url.trim()) {
        rowErrors.url = "URL is required"
        hasErrors = true
      } else {
        const urlError = validateUrlValue(row.url)
        if (urlError) {
          rowErrors.url = urlError
          hasErrors = true
        }
      }
      
      // Validate Email
      if (!row.email.trim()) {
        rowErrors.email = "Email is required"
        hasErrors = true
      } else if (!isValidEmail(row.email)) {
        rowErrors.email = `Invalid email format: ${row.email}`
        hasErrors = true
      }
      
      // Check for duplicates
      if (row.url.trim() && row.email.trim()) {
        const duplicateError = checkDuplicateExposedEmail(row.url, row.email, row.id)
        if (duplicateError) {
          rowErrors.url = duplicateError
          hasErrors = true
        }
      }
      
      if (Object.keys(rowErrors).length > 0) {
        errors[row.id] = rowErrors
      }
    })
    
    setRowErrors(errors)
    return !hasErrors
  }
  
  // Check for duplicate Exposed Email (URL + Email combination)
  const checkDuplicateExposedEmail = (url: string, email: string, currentRowId: string): string | null => {
    if (!config || !url.trim() || !email.trim() || !formOrganizationId) {
      return null
    }
    
    const urlField = config?.fields.url
    if (!urlField?.transform) return null
    
    const normalizedUrl = urlField.transform(url)
    if (!normalizedUrl) return null
    
    if (Array.isArray(findings)) {
      const editingFindingId = getEditingFindingId()
      
      const duplicate = findings.find((finding: any) => {
        // Skip the finding being edited
        if (isEditing && editingFindingId) {
          const findingId = normalizeFindingId(finding)
          if (findingId && editingFindingId && findingId === editingFindingId) {
            return false
          }
        }
        
        // Check organization
        const findingOrgId = finding.organization?.id || finding.organizationId
        if (findingOrgId !== formOrganizationId) {
          return false
        }
        
        // Check subsection
        const normalizedFormSubsection = formSubsection === formSection ? "" : (formSubsection || "")
        const normalizedFindingSubsection = finding.subsection === finding.section ? "" : (finding.subsection || "")
        if (normalizedFormSubsection !== normalizedFindingSubsection) {
          return false
        }
        
        // Check URL + Email combination
        const existingUrl = finding.url ? normalizeUrl(finding.url) : null
        const existingEmail = finding.email || null
        
        if (existingUrl && existingEmail) {
          return existingUrl.toLowerCase() === normalizedUrl.toLowerCase() &&
                 existingEmail.toLowerCase() === email.toLowerCase()
        }
        
        return false
      })
      
      if (duplicate) {
        return `${normalizedUrl} with email ${email} is already added for this organization`
      }
    }
    
    // Check for duplicates within the rows themselves
    const duplicateInRows = exposedEmailRows.find(row => 
      row.id !== currentRowId &&
      row.url.trim() &&
      row.email.trim() &&
      urlField.transform(row.url)?.toLowerCase() === normalizedUrl.toLowerCase() &&
      row.email.toLowerCase() === email.toLowerCase()
    )
    
    if (duplicateInRows) {
      return "This URL and email combination already exists in your input"
    }
    
    return null
  }

  // Check for duplicate domain (single domain) - works for all sections
  const checkDuplicateDomain = (value: string): string | null => {
    if (!config || !value.trim() || !formOrganizationId) {
      return null
    }

    const urlField = config?.fields.url

    if (urlField?.transform) {
      // For Exposed Emails and Clone Site, parse comma-separated format first
      let urlToCheck = value
      if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
        const parsed = parseLineWithOptional(value)
        urlToCheck = parsed.url
      }
      
      // Extract domain from form input
      const newDomain = urlField.transform(urlToCheck)

      if (newDomain && Array.isArray(findings)) {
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
            // Domain Watch: extract domain only (ignore path)
            existingValue = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
          } else if (formSection === "Email Fraud") {
            existingValue = finding.emailAddress || finding.url || null
          } else {
            // For other URL-based sections: use full normalized URL (include path)
            if (finding.url) {
              existingValue = normalizeUrl(finding.url)
            } else {
              existingValue = null
            }
          }

          // Normalize newDomain for comparison
          let normalizedNewDomain = newDomain
          if (formSection === "Domain Watch") {
            // Domain Watch: newDomain is already a domain from transform, use as is
            normalizedNewDomain = newDomain
          } else if (formSection !== "Email Fraud") {
            // For other URL sections: newDomain is already a normalized full URL from transform, use as is
            normalizedNewDomain = newDomain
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
        .map((domain) => {
          // For Exposed Emails and Clone Site, parse comma-separated format first
          if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
            const parsed = parseLineWithOptional(domain)
            return urlField.transform(parsed.url)
          }
          return urlField.transform(domain)
        })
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
        // For Exposed Emails and Clone Site, parse comma-separated format first
        let urlToTransform = domain
        if (formSubsection === "Exposed Emails" || formSubsection === "Clone Site") {
          const parsed = parseLineWithOptional(domain)
          urlToTransform = parsed.url
        }
        
        const newDomain = urlField.transform(urlToTransform)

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
              // Domain Watch: extract domain only (ignore path)
              existingValue = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
            } else if (formSection === "Email Fraud") {
              existingValue = finding.emailAddress || finding.url || null
            } else {
              // For other URL-based sections: use full normalized URL (include path)
              if (finding.url) {
                existingValue = normalizeUrl(finding.url)
              } else {
                existingValue = null
              }
            }
            
            // Normalize newDomain for comparison
            let normalizedNewDomain = newDomain
            if (formSection === "Domain Watch") {
              // Domain Watch: newDomain is already a domain from transform, use as is
              normalizedNewDomain = newDomain
            } else if (formSection !== "Email Fraud") {
              // For other URL sections: newDomain is already a normalized full URL from transform, use as is
              normalizedNewDomain = newDomain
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
    setTagsTouched(true)

    if (selectedTagValues.length === 0) {
      setTagsError("Select at least one tag.")
      return
    }
    
    // Special handling for Exposed Emails with two-field approach
    if (formSubsection === "Exposed Emails") {
      if (!validateExposedEmailRows()) {
        return
      }
      onSubmit(exposedEmailRows)
      return
    }
    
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
            <SearchableOrganizationSelect
              value={formOrganizationId || ""}
              onValueChange={onOrganizationChange}
              organizations={availableOrganizations}
              valueBy="id"
              disabled={isEditing}
              placeholder="Select organization"
              triggerClassName={isEditing ? "opacity-50 cursor-not-allowed" : undefined}
            />
          </div>
          {/* Row 2: URL/Asset (full width) - Special handling for Exposed Emails */}
          {formSubsection === "Exposed Emails" ? (
            <div className="space-y-3 md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL & Email</p>
              <div className="space-y-3">
                {exposedEmailRows.map((row) => (
                  <div key={row.id} className="flex gap-3 items-start">
                    <div className="flex-1 space-y-1">
                      <Input
                        placeholder="example.com"
                        value={row.url}
                        onChange={(e) => handleExposedEmailRowChange(row.id, "url", e.target.value)}
                        className={rowErrors[row.id]?.url ? "border-red-500 focus-visible:ring-red-500" : ""}
                      />
                      {rowErrors[row.id]?.url && (
                        <p className="text-xs text-red-500">{rowErrors[row.id].url}</p>
                      )}
                    </div>
                    <div className="flex-1 space-y-1">
                      <Input
                        placeholder="user@example.com"
                        value={row.email}
                        onChange={(e) => handleExposedEmailRowChange(row.id, "email", e.target.value)}
                        className={rowErrors[row.id]?.email ? "border-red-500 focus-visible:ring-red-500" : ""}
                      />
                      {rowErrors[row.id]?.email && (
                        <p className="text-xs text-red-500">{rowErrors[row.id].email}</p>
                      )}
                    </div>
                    {exposedEmailRows.length > 1 && row.id !== exposedEmailRows[0]?.id && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveExposedEmailRow(row.id)}
                        className="mt-0 h-10 w-10 shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {!isEditing && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleAddExposedEmailRow}
                          className="w-full"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add another record
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Add another record</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2 md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{urlLabelWithOptional}</p>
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
          )}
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
            <StringMultiSelect
              selectedValues={selectedTagValues}
              onChange={handleTagsChange}
              options={tagOptions}
              getColor={getTagColor}
              placeholder="Select one or more tags"
              searchPlaceholder="Search CubeX tags..."
              emptyMessage="No active CubeX tags found."
              loading={isLoadingTagOptions}
              loadingMessage="Loading CubeX tags..."
              triggerClassName={tagsTouched && tagsError ? "border-red-500 focus-visible:ring-red-500" : undefined}
            />
            {tagsTouched && tagsError ? (
              <p className="text-xs text-red-500">{tagsError}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reported By</p>
            <Select value={formReportedBy} onValueChange={(value) => onReportedByChange?.(value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select reporter" />
              </SelectTrigger>
              <SelectContent>
                {REPORTED_BY_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
