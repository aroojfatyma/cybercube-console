export type InfostealerType = "EMPLOYEE" | "THIRD_PARTY" | "CUSTOMER"

export interface InfostealerLog {
  id: string | number
  leakId?: string
  url: string
  username: string
  email?: string
  password: string | null
  status: "New" | "Investigating" | "False Positive" | "Mitigated"
  date: string
  type: InfostealerType
  org_id?: string
  createdAt?: string
  updatedAt?: string
  // Derived fields used only in the UI layer
  email_domain?: string
  url_domain?: string
}

export interface InfostealerResponse {
  items: InfostealerLog[]
  total: number
  page: number
  pageSize: number
}

export type InfostealerRiskLevel = "Low" | "Medium" | "High"

export interface InfostealerGroup {
  identifier: string
  totalHits: number
  riskLevel: InfostealerRiskLevel
  firstSeen: string
  lastSeen: string
  latestRecord: InfostealerLog
}

export interface InfostealerGroupResponse {
  items: InfostealerGroup[]
  total: number
  page: number
  pageSize: number
}

export interface InfostealerSummaryItem {
  type: InfostealerType
  count: number
}

// Card Leaks Types
export type CardLeakStatus = "New" | "Investigating" | "Reviewed" | "False Positive"

export interface CardLeakRecord {
  id: string
  cardNumber: string
  bin: string
  last4: string
  expiryDate: string
  brand: string
  category: string
  cardType: string
  issuingBank: string
  country: string
  hits: number
  status: CardLeakStatus
  organizationId?: number | null
  uniqueId?: string
  month?: string
  year?: string
  cvv?: string
  createdAt?: string
  updatedAt?: string
}

export interface CardLeaksResponse {
  records: CardLeakRecord[]
  pagination: {
    page: number
    limit: number
    total: number
  }
}

export interface CardLeakStatsBucket {
  count: number
  bin?: string
  issuingBank?: string
  country?: string
  brand?: string
  cardType?: string
  status?: CardLeakStatus | string
  year?: string
}

export interface CardLeakStats {
  totalCards: number
  totalHits: number
  byBin: CardLeakStatsBucket[]
  byIssuingBank: CardLeakStatsBucket[]
  byCountry: CardLeakStatsBucket[]
  byBrand: CardLeakStatsBucket[]
  byCardType: CardLeakStatsBucket[]
  byStatus: CardLeakStatsBucket[]
  byExpiryYear: CardLeakStatsBucket[]
}

// Breach Credentials Types
export interface ApiBreachResponse {
  id: number
  breachId: string | number
  email: string
  password: string
  source: string
  domain: string
  date: string // ISO 8601 timestamp
  status: "new" | "under review" | "false positive" | "addressed"
  details: object // Raw JSON from BreachVIP API
  createdAt?: string
  updatedAt?: string
}

export interface BreachRecord {
  id: number
  breach_id: string
  email: string
  password: string
  source: string
  domain: string
  date: string
  status: "new" | "under review" | "false positive" | "addressed"
  details: object // Raw JSON from BreachVIP API
}
