// Country data with flags (using emoji flags)
export interface Country {
  name: string
  code: string // ISO 3166-1 alpha-2 code
  flag: string // Emoji flag
  region: string
  subRegion: string
}

// Region and Sub-Region structure
export interface Region {
  name: string
  subRegions: string[]
}

// Industry categories
export const INDUSTRIES = [
  "Banking",
  "Financial Services",
  "FinTech",
  "Insurance",
  "Investment & Asset Management",
  "Accounting & Auditing",
  "Legal Services",
  "Consulting",
  "Government (Federal / National)",
  "Government (State / Local)",
  "Ministries & Authorities",
  "Defense & Military",
  "Law Enforcement",
  "Judiciary",
  "Energy (Oil & Gas)",
  "Energy (Electricity & Power)",
  "Utilities (Water, Waste)",
  "Nuclear & Renewables",
  "Telecommunications",
  "Transportation & Logistics",
  "Aviation",
  "Maritime & Ports",
  "Railways",
  "Healthcare Providers",
  "Hospitals & Clinics",
  "Pharmaceuticals",
  "Biotechnology",
  "Medical Devices",
  "Health Insurance",
  "Retail",
  "E-Commerce",
  "Wholesale",
  "FMCG",
  "Luxury & Fashion",
  "Food & Beverage",
  "Manufacturing",
  "Industrial Equipment",
  "Automotive",
  "Aerospace",
  "Construction",
  "Engineering",
  "Information Technology",
  "Software & SaaS",
  "Cloud Services",
  "Data Centers",
  "Artificial Intelligence",
  "Cybersecurity",
  "Internet Services",
  "Schools",
  "Universities & Colleges",
  "Research Institutions",
  "Training Providers",
  "Media & Broadcasting",
  "Publishing",
  "Advertising & Marketing",
  "Gaming & eSports",
  "Film & Entertainment",
  "Real Estate",
  "Property Management",
  "Hotels & Resorts",
  "Travel & Tourism",
  "Airlines",
  "Non-Profit / NGOs",
  "Religious Organizations",
  "Sports Organizations",
  "Agriculture",
  "Mining",
  "Chemicals",
] as const

// Regions and Sub-Regions
export const REGIONS: Region[] = [
  {
    name: "North America",
    subRegions: ["Northern America", "Central America"],
  },
  {
    name: "Latin America & Caribbean",
    subRegions: ["South America", "Central America", "Caribbean"],
  },
  {
    name: "Europe",
    subRegions: ["Western Europe", "Eastern Europe", "Northern Europe", "Southern Europe"],
  },
  {
    name: "Middle East & North Africa (MENA)",
    subRegions: ["Middle East", "North Africa"],
  },
  {
    name: "Gulf Cooperation Council (GCC)",
    subRegions: ["Arabian Gulf States"],
  },
  {
    name: "Sub-Saharan Africa",
    subRegions: ["West Africa", "East Africa", "Central Africa", "Southern Africa"],
  },
  {
    name: "Asia-Pacific (APAC)",
    subRegions: ["East Asia", "South Asia", "Southeast Asia", "Oceania"],
  },
  {
    name: "Central Asia",
    subRegions: ["Central Asia"],
  },
]

// Comprehensive country list with flags, regions, and sub-regions
// Countries are mapped to their regions and sub-regions
export const COUNTRIES: Country[] = [
  // North America - Northern America
  { name: "United States", code: "US", flag: "🇺🇸", region: "North America", subRegion: "Northern America" },
  { name: "Canada", code: "CA", flag: "🇨🇦", region: "North America", subRegion: "Northern America" },
  { name: "Mexico", code: "MX", flag: "🇲🇽", region: "North America", subRegion: "Northern America" },
  
  // North America - Central America
  { name: "Guatemala", code: "GT", flag: "🇬🇹", region: "North America", subRegion: "Central America" },
  { name: "Belize", code: "BZ", flag: "🇧🇿", region: "North America", subRegion: "Central America" },
  { name: "El Salvador", code: "SV", flag: "🇸🇻", region: "North America", subRegion: "Central America" },
  { name: "Honduras", code: "HN", flag: "🇭🇳", region: "North America", subRegion: "Central America" },
  { name: "Nicaragua", code: "NI", flag: "🇳🇮", region: "North America", subRegion: "Central America" },
  { name: "Costa Rica", code: "CR", flag: "🇨🇷", region: "North America", subRegion: "Central America" },
  { name: "Panama", code: "PA", flag: "🇵🇦", region: "North America", subRegion: "Central America" },
  
  // Latin America & Caribbean - South America
  { name: "Brazil", code: "BR", flag: "🇧🇷", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Argentina", code: "AR", flag: "🇦🇷", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Chile", code: "CL", flag: "🇨🇱", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Colombia", code: "CO", flag: "🇨🇴", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Peru", code: "PE", flag: "🇵🇪", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Venezuela", code: "VE", flag: "🇻🇪", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Ecuador", code: "EC", flag: "🇪🇨", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Bolivia", code: "BO", flag: "🇧🇴", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Paraguay", code: "PY", flag: "🇵🇾", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Uruguay", code: "UY", flag: "🇺🇾", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Guyana", code: "GY", flag: "🇬🇾", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "Suriname", code: "SR", flag: "🇸🇷", region: "Latin America & Caribbean", subRegion: "South America" },
  { name: "French Guiana", code: "GF", flag: "🇬🇫", region: "Latin America & Caribbean", subRegion: "South America" },
  
  // Latin America & Caribbean - Caribbean
  { name: "Cuba", code: "CU", flag: "🇨🇺", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Jamaica", code: "JM", flag: "🇯🇲", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Haiti", code: "HT", flag: "🇭🇹", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Dominican Republic", code: "DO", flag: "🇩🇴", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Trinidad and Tobago", code: "TT", flag: "🇹🇹", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Barbados", code: "BB", flag: "🇧🇧", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Bahamas", code: "BS", flag: "🇧🇸", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  { name: "Puerto Rico", code: "PR", flag: "🇵🇷", region: "Latin America & Caribbean", subRegion: "Caribbean" },
  
  // Europe - Western Europe
  { name: "United Kingdom", code: "GB", flag: "🇬🇧", region: "Europe", subRegion: "Western Europe" },
  { name: "France", code: "FR", flag: "🇫🇷", region: "Europe", subRegion: "Western Europe" },
  { name: "Germany", code: "DE", flag: "🇩🇪", region: "Europe", subRegion: "Western Europe" },
  { name: "Italy", code: "IT", flag: "🇮🇹", region: "Europe", subRegion: "Western Europe" },
  { name: "Spain", code: "ES", flag: "🇪🇸", region: "Europe", subRegion: "Western Europe" },
  { name: "Netherlands", code: "NL", flag: "🇳🇱", region: "Europe", subRegion: "Western Europe" },
  { name: "Belgium", code: "BE", flag: "🇧🇪", region: "Europe", subRegion: "Western Europe" },
  { name: "Switzerland", code: "CH", flag: "🇨🇭", region: "Europe", subRegion: "Western Europe" },
  { name: "Austria", code: "AT", flag: "🇦🇹", region: "Europe", subRegion: "Western Europe" },
  { name: "Portugal", code: "PT", flag: "🇵🇹", region: "Europe", subRegion: "Western Europe" },
  { name: "Ireland", code: "IE", flag: "🇮🇪", region: "Europe", subRegion: "Western Europe" },
  { name: "Luxembourg", code: "LU", flag: "🇱🇺", region: "Europe", subRegion: "Western Europe" },
  { name: "Monaco", code: "MC", flag: "🇲🇨", region: "Europe", subRegion: "Western Europe" },
  { name: "Liechtenstein", code: "LI", flag: "🇱🇮", region: "Europe", subRegion: "Western Europe" },
  
  // Europe - Eastern Europe
  { name: "Russia", code: "RU", flag: "🇷🇺", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Poland", code: "PL", flag: "🇵🇱", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Ukraine", code: "UA", flag: "🇺🇦", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Romania", code: "RO", flag: "🇷🇴", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Czech Republic", code: "CZ", flag: "🇨🇿", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Hungary", code: "HU", flag: "🇭🇺", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Bulgaria", code: "BG", flag: "🇧🇬", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Slovakia", code: "SK", flag: "🇸🇰", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Croatia", code: "HR", flag: "🇭🇷", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Serbia", code: "RS", flag: "🇷🇸", region: "Europe", subRegion: "Eastern Europe" },
  { name: "Belarus", code: "BY", flag: "🇧🇾", region: "Europe", subRegion: "Eastern Europe" },
  
  // Europe - Northern Europe
  { name: "Sweden", code: "SE", flag: "🇸🇪", region: "Europe", subRegion: "Northern Europe" },
  { name: "Norway", code: "NO", flag: "🇳🇴", region: "Europe", subRegion: "Northern Europe" },
  { name: "Denmark", code: "DK", flag: "🇩🇰", region: "Europe", subRegion: "Northern Europe" },
  { name: "Finland", code: "FI", flag: "🇫🇮", region: "Europe", subRegion: "Northern Europe" },
  { name: "Iceland", code: "IS", flag: "🇮🇸", region: "Europe", subRegion: "Northern Europe" },
  { name: "Estonia", code: "EE", flag: "🇪🇪", region: "Europe", subRegion: "Northern Europe" },
  { name: "Latvia", code: "LV", flag: "🇱🇻", region: "Europe", subRegion: "Northern Europe" },
  { name: "Lithuania", code: "LT", flag: "🇱🇹", region: "Europe", subRegion: "Northern Europe" },
  
  // Europe - Southern Europe
  { name: "Greece", code: "GR", flag: "🇬🇷", region: "Europe", subRegion: "Southern Europe" },
  { name: "Turkey", code: "TR", flag: "🇹🇷", region: "Europe", subRegion: "Southern Europe" },
  { name: "Cyprus", code: "CY", flag: "🇨🇾", region: "Europe", subRegion: "Southern Europe" },
  { name: "Malta", code: "MT", flag: "🇲🇹", region: "Europe", subRegion: "Southern Europe" },
  
  // Middle East & North Africa (MENA) - Middle East
  { name: "Saudi Arabia", code: "SA", flag: "🇸🇦", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Israel", code: "IL", flag: "🇮🇱", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "United Arab Emirates", code: "AE", flag: "🇦🇪", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Iran", code: "IR", flag: "🇮🇷", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Iraq", code: "IQ", flag: "🇮🇶", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Jordan", code: "JO", flag: "🇯🇴", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Lebanon", code: "LB", flag: "🇱🇧", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Syria", code: "SY", flag: "🇸🇾", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Yemen", code: "YE", flag: "🇾🇪", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Oman", code: "OM", flag: "🇴🇲", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Kuwait", code: "KW", flag: "🇰🇼", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Qatar", code: "QA", flag: "🇶🇦", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  { name: "Bahrain", code: "BH", flag: "🇧🇭", region: "Middle East & North Africa (MENA)", subRegion: "Middle East" },
  
  // Middle East & North Africa (MENA) - North Africa
  { name: "Egypt", code: "EG", flag: "🇪🇬", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  { name: "Algeria", code: "DZ", flag: "🇩🇿", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  { name: "Morocco", code: "MA", flag: "🇲🇦", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  { name: "Tunisia", code: "TN", flag: "🇹🇳", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  { name: "Libya", code: "LY", flag: "🇱🇾", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  { name: "Sudan", code: "SD", flag: "🇸🇩", region: "Middle East & North Africa (MENA)", subRegion: "North Africa" },
  
  // Note: GCC countries (Saudi Arabia, UAE, Kuwait, Qatar, Bahrain, Oman) are already listed above
  // under "Middle East & North Africa (MENA)" and also belong to "Gulf Cooperation Council (GCC)"
  // They inherit both regions for analytics purposes
  
  // Sub-Saharan Africa - West Africa
  { name: "Nigeria", code: "NG", flag: "🇳🇬", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Ghana", code: "GH", flag: "🇬🇭", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Senegal", code: "SN", flag: "🇸🇳", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Ivory Coast", code: "CI", flag: "🇨🇮", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Mali", code: "ML", flag: "🇲🇱", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Burkina Faso", code: "BF", flag: "🇧🇫", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  { name: "Niger", code: "NE", flag: "🇳🇪", region: "Sub-Saharan Africa", subRegion: "West Africa" },
  
  // Sub-Saharan Africa - East Africa
  { name: "Kenya", code: "KE", flag: "🇰🇪", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  { name: "Ethiopia", code: "ET", flag: "🇪🇹", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  { name: "Tanzania", code: "TZ", flag: "🇹🇿", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  { name: "Uganda", code: "UG", flag: "🇺🇬", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  { name: "Rwanda", code: "RW", flag: "🇷🇼", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  { name: "Somalia", code: "SO", flag: "🇸🇴", region: "Sub-Saharan Africa", subRegion: "East Africa" },
  
  // Sub-Saharan Africa - Central Africa
  { name: "Democratic Republic of the Congo", code: "CD", flag: "🇨🇩", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  { name: "Cameroon", code: "CM", flag: "🇨🇲", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  { name: "Chad", code: "TD", flag: "🇹🇩", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  { name: "Central African Republic", code: "CF", flag: "🇨🇫", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  { name: "Gabon", code: "GA", flag: "🇬🇦", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  { name: "Republic of the Congo", code: "CG", flag: "🇨🇬", region: "Sub-Saharan Africa", subRegion: "Central Africa" },
  
  // Sub-Saharan Africa - Southern Africa
  { name: "South Africa", code: "ZA", flag: "🇿🇦", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Zimbabwe", code: "ZW", flag: "🇿🇼", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Botswana", code: "BW", flag: "🇧🇼", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Namibia", code: "NA", flag: "🇳🇦", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Angola", code: "AO", flag: "🇦🇴", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Mozambique", code: "MZ", flag: "🇲🇿", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Zambia", code: "ZM", flag: "🇿🇲", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  { name: "Malawi", code: "MW", flag: "🇲🇼", region: "Sub-Saharan Africa", subRegion: "Southern Africa" },
  
  // Asia-Pacific (APAC) - East Asia
  { name: "China", code: "CN", flag: "🇨🇳", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  { name: "Japan", code: "JP", flag: "🇯🇵", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  { name: "South Korea", code: "KR", flag: "🇰🇷", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  { name: "North Korea", code: "KP", flag: "🇰🇵", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  { name: "Taiwan", code: "TW", flag: "🇹🇼", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  { name: "Mongolia", code: "MN", flag: "🇲🇳", region: "Asia-Pacific (APAC)", subRegion: "East Asia" },
  
  // Asia-Pacific (APAC) - South Asia
  { name: "India", code: "IN", flag: "🇮🇳", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Pakistan", code: "PK", flag: "🇵🇰", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Bangladesh", code: "BD", flag: "🇧🇩", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Sri Lanka", code: "LK", flag: "🇱🇰", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Nepal", code: "NP", flag: "🇳🇵", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Bhutan", code: "BT", flag: "🇧🇹", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Maldives", code: "MV", flag: "🇲🇻", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  { name: "Afghanistan", code: "AF", flag: "🇦🇫", region: "Asia-Pacific (APAC)", subRegion: "South Asia" },
  
  // Asia-Pacific (APAC) - Southeast Asia
  { name: "Indonesia", code: "ID", flag: "🇮🇩", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Thailand", code: "TH", flag: "🇹🇭", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Vietnam", code: "VN", flag: "🇻🇳", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Philippines", code: "PH", flag: "🇵🇭", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Malaysia", code: "MY", flag: "🇲🇾", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Singapore", code: "SG", flag: "🇸🇬", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Myanmar", code: "MM", flag: "🇲🇲", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Cambodia", code: "KH", flag: "🇰🇭", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Laos", code: "LA", flag: "🇱🇦", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "Brunei", code: "BN", flag: "🇧🇳", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  { name: "East Timor", code: "TL", flag: "🇹🇱", region: "Asia-Pacific (APAC)", subRegion: "Southeast Asia" },
  
  // Asia-Pacific (APAC) - Oceania
  { name: "Australia", code: "AU", flag: "🇦🇺", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  { name: "New Zealand", code: "NZ", flag: "🇳🇿", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  { name: "Papua New Guinea", code: "PG", flag: "🇵🇬", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  { name: "Fiji", code: "FJ", flag: "🇫🇯", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  { name: "Samoa", code: "WS", flag: "🇼🇸", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  { name: "Tonga", code: "TO", flag: "🇹🇴", region: "Asia-Pacific (APAC)", subRegion: "Oceania" },
  
  // Central Asia
  { name: "Kazakhstan", code: "KZ", flag: "🇰🇿", region: "Central Asia", subRegion: "Central Asia" },
  { name: "Uzbekistan", code: "UZ", flag: "🇺🇿", region: "Central Asia", subRegion: "Central Asia" },
  { name: "Turkmenistan", code: "TM", flag: "🇹🇲", region: "Central Asia", subRegion: "Central Asia" },
  { name: "Kyrgyzstan", code: "KG", flag: "🇰🇬", region: "Central Asia", subRegion: "Central Asia" },
  { name: "Tajikistan", code: "TJ", flag: "🇹🇯", region: "Central Asia", subRegion: "Central Asia" },
]

// Deduplicate countries by code (keep first occurrence)
const deduplicateCountries = (countries: Country[]): Country[] => {
  const seen = new Set<string>()
  return countries.filter(country => {
    if (seen.has(country.code)) {
      return false
    }
    seen.add(country.code)
    return true
  })
}

// Get all countries sorted alphabetically (deduplicated)
export const COUNTRIES_SORTED = deduplicateCountries([...COUNTRIES]).sort((a, b) => a.name.localeCompare(b.name))

const COUNTRY_BY_NAME = new Map(
  COUNTRIES_SORTED.map((country) => [country.name.toLowerCase(), country]),
)

const COUNTRY_BY_CODE = new Map(
  COUNTRIES_SORTED.map((country) => [country.code.toLowerCase(), country]),
)

/** Common API / form aliases → canonical country name in COUNTRIES_SORTED */
const COUNTRY_NAME_ALIASES: Record<string, string> = {
  usa: "United States",
  us: "United States",
  "united states of america": "United States",
  uk: "United Kingdom",
  "great britain": "United Kingdom",
  uae: "United Arab Emirates",
  ksa: "Saudi Arabia",
  "kingdom of saudi arabia": "Saudi Arabia",
  "south korea": "South Korea",
  "north korea": "North Korea",
  "czechia": "Czech Republic",
  "ivory coast": "Ivory Coast",
  "cote d'ivoire": "Ivory Coast",
}

// Get all unique regions
export const ALL_REGIONS = Array.from(new Set(COUNTRIES.map(c => c.region))).sort()

// Get all unique sub-regions
export const ALL_SUB_REGIONS = Array.from(new Set(COUNTRIES.map(c => c.subRegion))).sort()

// Helper functions
export function getCountriesByRegion(region: string): Country[] {
  return COUNTRIES_SORTED.filter(c => c.region === region)
}

export function getCountriesBySubRegion(subRegion: string): Country[] {
  return COUNTRIES_SORTED.filter(c => c.subRegion === subRegion)
}

export function getSubRegionsByRegion(region: string): string[] {
  return Array.from(new Set(COUNTRIES.filter(c => c.region === region).map(c => c.subRegion))).sort()
}

export function getCountryByName(name: string): Country | undefined {
  const key = name.trim().toLowerCase()
  if (!key) return undefined
  const alias = COUNTRY_NAME_ALIASES[key]
  if (alias) return COUNTRY_BY_NAME.get(alias.toLowerCase())
  if (key.length === 2) return COUNTRY_BY_CODE.get(key)
  return COUNTRY_BY_NAME.get(key)
}

/** Emoji flag (legacy / fallback) */
export function getCountryFlag(name: string): string | null {
  return getCountryByName(name)?.flag ?? null
}

/** ISO 3166-1 alpha-2 code for flag images */
export function getCountryCode(name: string): string | null {
  return getCountryByName(name)?.code ?? null
}

const FLAG_ICONS_CDN =
  "https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3"

function resolveCountryCode(name: string, code?: string): string | null {
  const fromProp = code?.trim()
  if (fromProp && fromProp.length === 2) return fromProp.toUpperCase()
  return getCountryCode(name)
}

/** Rectangular flag SVG (jsDelivr / lipis flag-icons) */
export function getCountryFlagImageUrl(name: string, code?: string): string | null {
  const resolved = resolveCountryCode(name, code)
  if (!resolved) return null
  return `${FLAG_ICONS_CDN}/${resolved.toLowerCase()}.svg`
}

/** PNG fallback when SVG cannot load */
export function getCountryFlagPngUrl(name: string, width = 40, code?: string): string | null {
  const resolved = resolveCountryCode(name, code)
  if (!resolved) return null
  return `https://flagcdn.com/w${width}/${resolved.toLowerCase()}.png`
}
