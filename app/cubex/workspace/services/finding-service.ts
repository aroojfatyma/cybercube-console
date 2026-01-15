// Generic finding service that uses configuration for all CRUD operations
import { apiClient } from "@/lib/api-client"
import { getFindingConfig } from "../config/finding-config"
import { extractFindingId, extractOrgIdFromFinding, extractDomainFromUrl } from "../utils/finding-transformers"
import { statusToApiMap, severityToApiMap } from "../utils/finding-helpers"

export type FormData = {
  url: string
  tags: string
  severity: string
  organizationId: string | null
}

// Create a finding
export async function createFinding(
  section: string,
  subsection: string,
  formData: FormData,
  refetchFunctions: Record<string, () => Promise<void>>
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
  // Note: For Social Media, status will be set from severity, so don't include default status yet
  const requestBody: any = {
    org_id: formData.organizationId,
  }
  
  // Add default values (status will be overridden for Social Media if severity is provided)
  if (section !== "Social Media" || !formData.severity) {
    Object.assign(requestBody, configWithRefetch.defaultValues)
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

    // Skip if no value and not required
    if (!formValue && !fieldConfig.required) {
      continue
    }

    // Validate if validator exists
    if (fieldConfig.validate && formValue) {
      if (!fieldConfig.validate(formValue)) {
        const fieldLabel = fieldConfig.label || fieldName
        return { success: false, error: `Invalid ${fieldLabel}` }
      }
    }

    // Transform value
    let transformedValue = formValue
    if (fieldConfig.transform && formValue) {
      transformedValue = fieldConfig.transform(formValue)
    }

    // Special handling for Social Media: send both severity and status separately
    if (fieldName === "severity" && section === "Social Media") {
      // Send severity as severity (actual severity value)
      requestBody.severity = severityToApiMap[formValue] || "MEDIUM"
      // Also set status based on severity logic (Critical/High -> APPROVED, others -> MONITORING)
      requestBody.status = statusToApiMap[formValue === "Critical" || formValue === "High" ? "Approved" : "Monitoring"]
      continue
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

  // Ensure Social Media has a status (set default if severity wasn't provided)
  if (section === "Social Media" && !requestBody.status) {
    requestBody.status = configWithRefetch.defaultValues.status || "MONITOR"
  }

  // Call API
  const response = await apiClient.post(configWithRefetch.endpoint.create, requestBody)

  if (response.error) {
    return {
      success: false,
      error: response.error?.message || response.error || "Failed to create finding",
    }
  }

  // Refetch data
  await configWithRefetch.refetch()

  return { success: true }
}

// Update a finding
export async function updateFinding(
  finding: any,
  formData: FormData,
  refetchFunctions: Record<string, () => Promise<void>>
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
  if (formData.url) {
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

      // Special handling for Domain Watch - use transformed domain directly
      if (section === "Domain Watch") {
        // Transform already extracts and validates the domain
        if (!transformedValue) {
          return { success: false, error: "Please enter a valid domain" }
        }
        requestBody.domain = transformedValue
      } else {
        // Use correct API field name
        const apiFieldName = urlField.apiField || "url"
        requestBody[apiFieldName] = transformedValue
      }

      // Handle domain extraction for phishing/bogus
      if (section === "Malicious Sites" && (subsection === "Phishing" || subsection === "Bogus Site")) {
        const domain = extractDomainFromUrl(transformedValue)
        if (!domain) {
          return { success: false, error: "Could not extract domain from URL" }
        }
        requestBody.domain = domain
      }
    }
  }

  // Handle severity
  if (formData.severity) {
    const severityField = configWithRefetch.fields.severity
    
    // Special handling for Social Media: send both severity and status separately
    if (section === "Social Media") {
      // Send severity as severity (actual severity value)
      requestBody.severity = severityToApiMap[formData.severity] || "MEDIUM"
      // Also set status based on severity logic (Critical/High -> APPROVED, others -> MONITORING)
      requestBody.status = statusToApiMap[formData.severity === "Critical" || formData.severity === "High" ? "Approved" : "Monitoring"]
    } else {
      // For other sections, use transform if available
      if (severityField?.transform) {
        requestBody.severity = severityField.transform(formData.severity)
      } else {
        requestBody.severity = severityToApiMap[formData.severity] || "MEDIUM"
      }
    }
  }

  // Handle tags
  if (formData.tags) {
    const tagsField = configWithRefetch.fields.tags
    if (tagsField?.transform) {
      const tags = tagsField.transform(formData.tags)
      if (tags.length > 0) {
        requestBody.tags = tags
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

  // Refetch data
  await configWithRefetch.refetch()

  return { success: true }
}

// Delete a finding
export async function deleteFinding(
  finding: any,
  refetchFunctions: Record<string, () => Promise<void>>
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

  // Refetch data
  await configWithRefetch.refetch()

  return { success: true }
}

// Update finding status
export async function updateFindingStatus(
  finding: any,
  newStatus: string,
  refetchFunctions: Record<string, () => Promise<void>>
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

  // Refetch data
  await configWithRefetch.refetch()

  return { success: true }
}
