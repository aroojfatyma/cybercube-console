/** Single claim item from latestClaims (full shape from API) */
export interface ClaimListItem {
  id: string
  title: string
  category: string
  threatActor: string
  victim: string
  publishedDate: string
  content?: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
  country?: string
  subregion?: string
  imageUuids?: string[]
  tags?: string[]
  source?: string
  claimUrl?: string
  isManual?: boolean
}

/** Response shape from GET /api/threat/landscape */
export interface LandscapeData {
  stats: {
    totalClaims: number
    totalRansomware: number
    totalDDoS: number
    mostTargetedCountry: { name: string; count: number } | null
    mostTargetedIndustry: { name: string; count: number } | null
  }
  topCountries: Array<{ name: string; count: number }>
  topIndustries: Array<{ name: string; count: number }>
  attackTypeDistribution: Array<{ category: string; count: number }>
  topRansomwareGroups: Array<{ name: string; count: number }>
  attacksOverTime: Array<{ period: string; count: number }>
  latestClaims: Array<ClaimListItem>
  claimsByCountry: Array<{ country: string; count: number }>
}

export interface FilterOptions {
  regions: string[]
  countries: string[]
  industries: string[]
}
