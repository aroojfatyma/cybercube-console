export const WHITELIST_CATEGORIES = [
  "Social Media",
  "Domains",
  "Data Leaks",
  "Malicious Sites",
  "Fake Ads",
  "Fake Hiring",
  "Rogue Apps",
  "Lead Generation",
  "Fake Location",
  "Leaks",
] as const

export type WhitelistCategory = (typeof WHITELIST_CATEGORIES)[number]

export type WhitelistStatus = "Active" | "Disabled"

export type WhitelistAddedBy = "System" | "Member"

export type WhitelistEntry = {
  id: string
  value: string
  category: WhitelistCategory
  organizationId: string
  organization?: string
  addedBy: WhitelistAddedBy
  status: WhitelistStatus
  addedAt: string
  updatedAt: string
}

export type WhitelistFormState = {
  value: string
  category: WhitelistCategory
  organization: string
  status: WhitelistStatus
  addedBy: WhitelistAddedBy
}
