// Configuration for all finding types - handles different endpoints, fields, and transformations
import { 
  normalizeUrl, 
  extractDomainFromUrl, 
  parseTags,
  extractFindingId,
  extractOrgIdFromFinding 
} from "../utils/finding-transformers"
import { 
  isValidUrl, 
  isValidDomain, 
  isValidEmail 
} from "../utils/finding-validators"
import { 
  severityToApiMap, 
  statusToApiMap,
  getCurrentISO 
} from "../utils/finding-helpers"
import { toApiReportedBy } from "../utils/reported-by"

// Type definitions for configuration
export type FindingConfig = {
  endpoint: {
    create: string
    update: (id: string) => string
    delete: (id: string) => string
    status: (id: string) => string
  }
  fields: {
    [key: string]: {
      transform?: (value: any) => any
      validate?: (value: any) => boolean
      apiField?: string // Different API field name
      default?: any | (() => any)
      required?: boolean
      label?: string // Different label for form
    }
  }
  defaultValues: {
    [key: string]: any
  }
  defaultSeverity: string // Default severity for form (e.g., "Low", "High", "Medium")
  supportsBulkAdd: boolean // Whether this finding type supports bulk add (comma-separated)
  refetch: () => Promise<void>
  getEndpointForSubsection?: (subsection: string) => {
    create: string
    update: (id: string) => string
    delete: (id: string) => string
    status: (id: string) => string
  }
}

// Helper to create endpoint functions
const createEndpoints = (basePath: string) => ({
  create: basePath,
  update: (id: string) => `${basePath}/${id}`,
  delete: (id: string) => `${basePath}/${id}`,
  status: (id: string) => `${basePath}/${id}`,
})

// Main configuration object
export const FINDING_CONFIG: Record<string, Record<string, FindingConfig>> = {
  "Domain Watch": {
    "Impersonated Domain": {
      endpoint: createEndpoints("/domain-watch/impersonated-domains"),
      fields: {
        url: {
          transform: (url: string) => {
            const normalized = normalizeUrl(url.trim())
            return extractDomainFromUrl(normalized)
          },
          validate: (url: string) => {
            if (!url || !url.trim()) return false
            // Normalize URL (adds protocol if missing)
            const normalized = normalizeUrl(url.trim())
            // Extract domain from URL (handles both URLs with protocol and plain domains)
            const domain = extractDomainFromUrl(normalized)
            // Validate that we got a valid domain
            return domain !== null && isValidDomain(domain)
          },
          apiField: "domain",
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "HIGH",
        },
        tags: {
          transform: (tags: string) => parseTags(tags),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        firstSeen: {
          default: getCurrentISO,
        },
        lastSeen: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "MONITOR",
      },
      defaultSeverity: "Low",
      supportsBulkAdd: true,
      refetch: async () => {
        // Will be injected from component
        throw new Error("refetch not injected")
      },
    },
  },
  "Social Media": {
    "Brand Impersonation": {
      endpoint: createEndpoints("/social-media/brand-impersonation"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        platform: {
          default: "TWITTER",
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "VVIP Impersonation": {
      endpoint: createEndpoints("/social-media/vvip-impersonation"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        targetExecutive: {
          default: "Executive",
        },
        platform: {
          default: "LINKEDIN",
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Data Exposure": {
    "Exposed Docs": {
      endpoint: createEndpoints("/data-exposure/exposed-docs"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Exposed Emails": {
      endpoint: createEndpoints("/data-exposure/exposed-emails"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        email: {
          transform: (email: string | null) => {
            if (email === null || email === undefined) return null
            const trimmed = email.trim()
            return trimmed || null
          },
          validate: (email: string | null) => {
            if (email === null || email === undefined) return false // Required, null is invalid
            if (!email.trim()) return false // Required, empty is invalid
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
            return emailRegex.test(email.trim())
          },
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "Low",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Exposed Tokens": {
      endpoint: createEndpoints("/data-exposure/exposed-tokens"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Exposed Repositories": {
      endpoint: createEndpoints("/data-exposure/exposed-repos"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Exposed Buckets": {
      endpoint: createEndpoints("/data-exposure/exposed-buckets"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Exposed Pastes": {
      endpoint: createEndpoints("/data-exposure/exposed-pastes"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
          apiField: "pasteUrl", // Special: uses pasteUrl instead of url
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Malicious Sites": {
    "Phishing": {
      endpoint: createEndpoints("/malicious-sites/phishing"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        domain: {
          transform: (url: string) => {
            const normalized = normalizeUrl(url.trim())
            return extractDomainFromUrl(normalized)
          },
          validate: (url: string) => {
            const normalized = normalizeUrl(url.trim())
            return extractDomainFromUrl(normalized) !== null
          },
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        detectionDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Bogus Site": {
      endpoint: createEndpoints("/malicious-sites/bogus-site"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        domain: {
          transform: (url: string) => {
            const normalized = normalizeUrl(url.trim())
            return extractDomainFromUrl(normalized)
          },
          validate: (url: string) => {
            const normalized = normalizeUrl(url.trim())
            return extractDomainFromUrl(normalized) !== null
          },
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        detectionDate: {
          default: getCurrentISO,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Clone Site": {
      endpoint: createEndpoints("/malicious-sites/clone-site"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        similarityPercent: {
          transform: (value: string | number | null) => {
            // Handle null/undefined
            if (value === null || value === undefined) return null
            // If already a number, validate and return
            if (typeof value === 'number') {
              return (isNaN(value) || value < 0 || value > 100) ? null : value
            }
            // If string, parse it
            if (typeof value === 'string') {
              if (!value.trim()) return null
              const num = parseFloat(value.trim())
              return isNaN(num) ? null : num
            }
            return null
          },
          validate: (value: string | number | null) => {
            // Optional field - null/undefined/empty is valid
            if (value === null || value === undefined) return true
            // If already a number, validate range
            if (typeof value === 'number') {
              return !isNaN(value) && value >= 0 && value <= 100
            }
            // If string, parse and validate
            if (typeof value === 'string') {
              if (!value.trim()) return true // Optional, empty is valid
              const num = parseFloat(value.trim())
              return !isNaN(num) && num >= 0 && num <= 100
            }
            return false
          },
          required: false,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        detectionDate: {
          default: getCurrentISO,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Fake Survey": {
      endpoint: createEndpoints("/malicious-sites/fake-survey"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        detectionDate: {
          default: getCurrentISO,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Malicious Redirect": {
      endpoint: createEndpoints("/malicious-sites/malicious-redirect"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
          apiField: "sourceUrl", // Special: uses sourceUrl instead of url
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        detectionDate: {
          default: getCurrentISO,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Fake Ads": {
    "Social Media Ads": {
      endpoint: createEndpoints("/malvertising/social-media-ads"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
          apiField: "adUrl", // Special: uses adUrl instead of url
          label: "Ad URL",
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        detectionDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
    "Google Ads": {
      endpoint: createEndpoints("/malvertising/google-ads"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
          apiField: "adUrl", // Special: uses adUrl instead of url
          label: "Ad URL",
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: (tags: string) => parseTags(tags, 50),
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        detectionDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Fake Hiring": {
    "": {
      endpoint: createEndpoints("/incidents/fake-hiring"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Rogue Apps": {
    "": {
      endpoint: createEndpoints("/incidents/rogue-app"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Lead Generation": {
    "": {
      endpoint: createEndpoints("/incidents/lead-generation"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        detectionDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "Low",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Email Fraud": {
    "": {
      endpoint: createEndpoints("/incidents/email-fraud"),
      fields: {
        url: {
          transform: (email: string) => email.trim(), // Just trim, no URL normalization
          validate: isValidEmail, // Different validator
          required: true,
          apiField: "emailAddress", // Special: uses emailAddress instead of url
          label: "Email Address",
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        receivedDate: {
          default: getCurrentISO, // Special: uses receivedDate instead of discoveryDate
        },
        source: {
          default: "Manual", // Required field
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Fake Location": {
    "": {
      endpoint: createEndpoints("/incidents/fake-location"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        discoveryDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
  "Malware": {
    "": {
      endpoint: createEndpoints("/incidents/malware"),
      fields: {
        url: {
          transform: normalizeUrl,
          validate: isValidUrl,
          required: true,
        },
        severity: {
          transform: (severity: string) => severityToApiMap[severity] || "MEDIUM",
        },
        tags: {
          transform: parseTags,
        },
        reportedBy: {
          transform: toApiReportedBy,
          required: true,
        },
        detectionDate: {
          default: getCurrentISO,
        },
      },
      defaultValues: {
        status: "APPROVED",
      },
      defaultSeverity: "High",
      supportsBulkAdd: true,
      refetch: async () => {
        throw new Error("refetch not injected")
      },
    },
  },
}

// Helper function to get config for a section/subsection
export const getFindingConfig = (
  section: string,
  subsection: string
): FindingConfig | null => {
  const sectionConfig = FINDING_CONFIG[section]
  if (!sectionConfig) return null
  
  // For sections without subsections, use empty string key
  const subsectionKey = subsection || ""
  return sectionConfig[subsectionKey] || null
}
