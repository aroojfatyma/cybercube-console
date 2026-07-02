// Generic finding service that uses configuration for all CRUD operations
import { apiClient } from "@/lib/api-client"
import { getFindingConfig } from "../config/finding-config"
import { extractFindingId, extractOrgIdFromFinding, extractDomainFromUrl, extractDomainWatchHostname, normalizeUrl, resolveDomainWatchUpdateValue } from "../utils/finding-transformers"
import { statusToApiMap, severityToApiMap } from "../utils/finding-helpers"
import { toApiReportedBy } from "../utils/reported-by"
import { store } from "@/store"
import { clearCache } from "@/store/slices/apiCacheSlice"
import {
  applyPlatformInference,
  resolveBulkCreateIncidentType,
} from "../utils/bulk-create-incident"

const BULK_CREATE_ENDPOINT = "/organizations/incidents/bulk-create"

export type FormData = {
  url: string
  tags: string
  severity: string
  status?: string
  organizationId: string | null
  email?: string | null
  similarityPercent?: number | null
  reportedBy?: string | null
}

// Helper function to refetch data with cache clearing and delay
async function refetchWithCacheClear(refetchFn: () => Promise<void>): Promise<void> {
  // Clear cache to ensure fresh data
  store.dispatch(clearCache())
  // Wait for backend to process changes
  await new Promise(resolve => setTimeout(resolve, 1000))
  await refetchFn()
}

// Create a finding
export async function createFinding(
  section: string,
  subsection: string,
  formData: FormData,
  refetchFunctions: Record<string, () => Promise<void>>,
  skipRefetch: boolean = false
): Promise<{ success: boolean; error?: string }> {
  const config = getFindingConfig(section, subsection)
  
  if (!config) {
    return { success: false, error: "Invalid section or subsection" }
  }

  // Inject refetch function
  const configWithRefetch = {
    ...config,
    refetch: refetchFunctions[section] || config.refetch,
  }

  // Validate organization
  if (!formData.organizationId) {
    return { success: false, error: "Please select an organization" }
  }

  // Build request body using config
  const requestBody: any = {
    org_id: formData.organizationId,
  }
  
  // Add default values
  Object.assign(requestBody, configWithRefetch.defaultValues)
  
  // Override status if provided in formData
  if (formData.status) {
    const apiStatus = statusToApiMap[formData.status] || "MONITOR"
    requestBody.status = apiStatus
  }

  // Process URL first (needed for domain extraction)
  let processedUrl: string | null = null
  if (formData.url && configWithRefetch.fields.url) {
    const urlField = configWithRefetch.fields.url
    if (urlField?.validate && !urlField.validate(formData.url)) {
      const fieldLabel = urlField.label || "URL"
      return { success: false, error: `Invalid ${fieldLabel}` }
    }
    processedUrl = urlField?.transform ? urlField.transform(formData.url) : formData.url
  }

  // Process each field using its config
  for (const [fieldName, fieldConfig] of Object.entries(configWithRefetch.fields)) {
    let formValue: any
    
    // Get value from formData (url field might be in formData.url)
    if (fieldName === "url") {
      formValue = processedUrl || formData.url
    } else if (fieldName === "tags") {
      formValue = formData.tags
    } else if (fieldName === "severity") {
      formValue = formData.severity
    } else if (fieldName === "email") {
      formValue = formData.email !== undefined ? formData.email : null
    } else if (fieldName === "similarityPercent") {
      formValue = formData.similarityPercent !== undefined ? formData.similarityPercent : null
    } else if (fieldName === "reportedBy") {
      formValue = formData.reportedBy !== undefined ? formData.reportedBy : null
    } else if (fieldName === "domain") {
      // Handle domain extraction for phishing/bogus (needs processed URL)
      if (section === "Malicious Sites" && (subsection === "Phishing" || subsection === "Bogus Site")) {
        if (processedUrl) {
          const domain = extractDomainFromUrl(processedUrl)
          if (!domain) {
            return { success: false, error: "Could not extract domain from URL" }
          }
          requestBody.domain = domain
        }
        continue
      }
      // For other cases, check defaults
      if (fieldConfig.default) {
        formValue = typeof fieldConfig.default === 'function' 
          ? fieldConfig.default() 
          : fieldConfig.default
      }
    } else {
      // For other fields, check if they have defaults
      if (fieldConfig.default) {
        formValue = typeof fieldConfig.default === 'function' 
          ? fieldConfig.default() 
          : fieldConfig.default
      }
    }

    // Check required fields
    if (fieldConfig.required && !formValue) {
      const fieldLabel = fieldConfig.label || fieldName
      return { success: false, error: `${fieldLabel} is required` }
    }

    // Skip if no value and not required (check for null/undefined, but allow 0 and empty string)
    if (formValue === null || formValue === undefined) {
      if (!fieldConfig.required) {
        continue
      }
    }

    // Validate if validator exists (check for null/undefined, but allow 0 and empty string)
    if (fieldConfig.validate && (formValue !== null && formValue !== undefined)) {
      if (!fieldConfig.validate(formValue)) {
        const fieldLabel = fieldConfig.label || fieldName
        return { success: false, error: `Invalid ${fieldLabel}` }
      }
    }

    // Transform value (check for null/undefined, but allow 0 and empty string)
    let transformedValue = formValue
    if (fieldConfig.transform && (formValue !== null && formValue !== undefined)) {
      transformedValue = fieldConfig.transform(formValue)
    }


    // Use correct API field name
    const apiFieldName = fieldConfig.apiField || fieldName
    requestBody[apiFieldName] = transformedValue

    // Handle defaults for fields that weren't in formData
    if (!formValue && fieldConfig.default) {
      requestBody[apiFieldName] = typeof fieldConfig.default === 'function'
        ? fieldConfig.default()
        : fieldConfig.default
    }
  }

  // Special handling for Exposed Pastes (remove url, keep pasteUrl)
  if (section === "Data Exposure" && subsection === "Exposed Pastes") {
    delete requestBody.url
  }

  // Special handling for Malicious Redirect (remove url, keep sourceUrl)
  if (section === "Malicious Sites" && subsection === "Malicious Redirect") {
    delete requestBody.url
  }

  const incidentType = resolveBulkCreateIncidentType(configWithRefetch.endpoint.create)
  applyPlatformInference(incidentType, requestBody)

  // Workspace creates use bulk-create so backend auto-screenshot worker runs
  const response = await apiClient.post(BULK_CREATE_ENDPOINT, {
    incidents: [{ type: incidentType, data: requestBody }],
    skipDuplicates: false,
  })

  if (response.error) {
    return {
      success: false,
      error: response.error?.message || response.error || "Failed to create finding",
    }
  }

  // Refetch data (with delay to ensure backend has processed, unless skipped for bulk operations)
  if (!skipRefetch) {
    await refetchWithCacheClear(configWithRefetch.refetch)
  }

  return { success: true }
}

// Update a finding
export async function updateFinding(
  finding: any,
  formData: FormData,
  refetchFunctions: Record<string, () => Promise<void>>,
  skipRefetch: boolean = false
): Promise<{ success: boolean; error?: string }> {
  const section = finding.section
  // Normalize subsection: if it equals the section label, use empty string (for sections without subsections)
  let subsection = finding.subsection || ""
  if (subsection === section) {
    subsection = ""
  }
  const config = getFindingConfig(section, subsection)

  if (!config) {
    return { success: false, error: "Invalid section or subsection" }
  }

  // Inject refetch function
  const configWithRefetch = {
    ...config,
    refetch: refetchFunctions[section] || config.refetch,
  }

  // Extract finding ID
  const findingId = extractFindingId(finding)
  if (!findingId) {
    return { success: false, error: "Invalid finding ID" }
  }

  // Extract org ID from finding
  const orgId = extractOrgIdFromFinding(finding)
  if (!orgId) {
    return { success: false, error: "Could not determine organization for this finding" }
  }

  // Build request body (only include fields that can be updated)
  const requestBody: any = {
    org_id: orgId,
  }

  // Process form fields
  if (section === "Domain Watch") {
    let domainValue =
      (formData.url?.trim() ? extractDomainWatchHostname(formData.url) : null) ||
      resolveDomainWatchUpdateValue(finding) ||
      null

    const needsDomain =
      Boolean(formData.url?.trim()) ||
      formData.tags !== undefined ||
      Boolean(formData.severity) ||
      Boolean(formData.status)

    if (needsDomain) {
      if (!domainValue) {
        return { success: false, error: "Could not determine domain for this finding" }
      }
      requestBody.domain = domainValue
    }
  } else if (formData.url) {
    const urlField = configWithRefetch.fields.url
    if (urlField) {
      // Validate
      if (urlField.validate && !urlField.validate(formData.url)) {
        return { success: false, error: "Invalid URL" }
      }

      // Transform
      let transformedValue = formData.url
      if (urlField.transform) {
        transformedValue = urlField.transform(formData.url)
      }

      if (section === "Malicious Sites" && (subsection === "Phishing" || subsection === "Bogus Site")) {
        const domain = extractDomainFromUrl(transformedValue)
        if (!domain) {
          return { success: false, error: "Could not extract domain from URL" }
        }
        requestBody.domain = domain
      } else {
        const apiFieldName = urlField.apiField || "url"
        requestBody[apiFieldName] = transformedValue
      }
    }
  }

  // Handle severity
  if (formData.severity) {
    const severityField = configWithRefetch.fields.severity
    
    // Use transform if available, otherwise map directly
    if (severityField?.transform) {
      requestBody.severity = severityField.transform(formData.severity)
    } else {
      requestBody.severity = severityToApiMap[formData.severity] || "MEDIUM"
    }
  }

  // Handle tags
  // Important: allow explicit empty array for full tag removal.
  if (formData.tags !== undefined) {
    const tagsField = configWithRefetch.fields.tags
    if (tagsField?.transform) {
      requestBody.tags = tagsField.transform(formData.tags)
    }
  }

  // Handle status
  if (formData.status) {
    const apiStatus = statusToApiMap[formData.status] || "MONITOR"
    requestBody.status = apiStatus
  }

  if (formData.reportedBy) {
    requestBody.reportedBy = toApiReportedBy(formData.reportedBy)
  }

  // Handle email field (for Exposed Emails)
  if (section === "Data Exposure" && subsection === "Exposed Emails") {
    const emailField = configWithRefetch.fields.email
    if (emailField) {
      const formValue = formData.email !== undefined ? formData.email : null
      if (formValue !== null && formValue !== undefined) {
        if (emailField.transform) {
          const transformed = emailField.transform(formValue)
          requestBody.email = transformed
        } else {
          requestBody.email = formValue
        }
      } else {
        // API requires email field to be present, send empty string if null
        requestBody.email = ""
      }
    }
  }

  // Special handling for Exposed Pastes
  if (section === "Data Exposure" && subsection === "Exposed Pastes") {
    if (requestBody.url) {
      requestBody.pasteUrl = requestBody.url
      delete requestBody.url
    }
  }

  // Special handling for Malicious Redirect
  if (section === "Malicious Sites" && subsection === "Malicious Redirect") {
    if (requestBody.url) {
      requestBody.sourceUrl = requestBody.url
      delete requestBody.url
    }
  }

  // Call API
  const response = await apiClient.patch(
    configWithRefetch.endpoint.update(findingId),
    requestBody
  )

  if (response.error) {
    return {
      success: false,
      error: response.error?.message || response.error || "Failed to update finding",
    }
  }

  // Refetch data (with delay to ensure backend has processed, unless skipped for bulk operations)
  if (!skipRefetch) {
    await refetchWithCacheClear(configWithRefetch.refetch)
  }

  return { success: true }
}

// Delete a finding
export async function deleteFinding(
  finding: any,
  refetchFunctions: Record<string, () => Promise<void>>,
  skipRefetch: boolean = false
): Promise<{ success: boolean; error?: string }> {
  const section = finding.section
  // Normalize subsection: if it equals the section label, use empty string (for sections without subsections)
  let subsection = finding.subsection || ""
  if (subsection === section) {
    subsection = ""
  }
  const config = getFindingConfig(section, subsection)

  if (!config) {
    return { success: false, error: "Invalid section or subsection" }
  }

  // Inject refetch function
  const configWithRefetch = {
    ...config,
    refetch: refetchFunctions[section] || config.refetch,
  }

  // Extract finding ID
  const findingId = extractFindingId(finding)
  if (!findingId) {
    return { success: false, error: "Invalid finding ID" }
  }

  // Call API
  const response = await apiClient.delete(configWithRefetch.endpoint.delete(findingId))

  if (response.error) {
    return {
      success: false,
      error: response.error?.message || response.error || "Failed to delete finding",
    }
  }

  // Refetch data (with delay to ensure backend has processed, unless skipped for bulk operations)
  if (!skipRefetch) {
    await refetchWithCacheClear(configWithRefetch.refetch)
  }

  return { success: true }
}

// Update finding status
export async function updateFindingStatus(
  finding: any,
  newStatus: string,
  refetchFunctions: Record<string, () => Promise<void>>,
  skipRefetch: boolean = false
): Promise<{ success: boolean; error?: string }> {
  const section = finding.section
  // Normalize subsection: if it equals the section label, use empty string (for sections without subsections)
  let subsection = finding.subsection || ""
  if (subsection === section) {
    subsection = ""
  }
  const config = getFindingConfig(section, subsection)

  if (!config) {
    return { success: false, error: "Invalid section or subsection" }
  }

  // Inject refetch function
  const configWithRefetch = {
    ...config,
    refetch: refetchFunctions[section] || config.refetch,
  }

  // Extract finding ID
  const findingId = extractFindingId(finding)
  if (!findingId) {
    return { success: false, error: "Invalid finding ID" }
  }

  // Extract org ID from finding
  const orgId = extractOrgIdFromFinding(finding)
  if (!orgId) {
    return { success: false, error: "Could not determine organization for this finding" }
  }

  // Map UI status to API status
  const apiStatus = statusToApiMap[newStatus] || "MONITOR"

  // Call API
  const response = await apiClient.patch(configWithRefetch.endpoint.status(findingId), {
    status: apiStatus,
    org_id: orgId,
  })

  if (response.error) {
    return {
      success: false,
      error: response.error?.message || response.error || "Failed to update status",
    }
  }

  // Refetch data (with delay to ensure backend has processed, unless skipped for bulk operations)
  if (!skipRefetch) {
    await refetchWithCacheClear(configWithRefetch.refetch)
  }

  return { success: true }
}
