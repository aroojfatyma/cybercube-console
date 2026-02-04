// Super-Domain mapping for Compliance (matches Compliance Hub)
export interface SuperDomain {
  id: string
  name: string
  shortName: string
  codes: string[]
  color: string
  icon: string
}

export const SUPER_DOMAINS: SuperDomain[] = [
  { id: 'security-ops', name: 'Security Operations & Resilience', shortName: 'Security Ops', codes: ['THR', 'VPM', 'MON', 'OPS', 'IRO', 'BCD'], color: '#ef3a5f', icon: 'shield-alert' },
  { id: 'infrastructure', name: 'Infrastructure & Perimeter Security', shortName: 'Infrastructure', codes: ['AST', 'NET', 'CLD', 'WEB', 'END', 'MDM', 'EMB', 'PES'], color: '#3b82f6', icon: 'server' },
  { id: 'grc', name: 'Governance, Risk & Compliance', shortName: 'GRC', codes: ['GOV', 'RSK', 'CPL', 'TPM', 'PRM', 'HRS', 'SAT'], color: '#7d5fa8', icon: 'scale' },
  { id: 'identity-data', name: 'Identity, Data & Privacy', shortName: 'Identity & Data', codes: ['IAC', 'DCH', 'PRI', 'CRY'], color: '#10b981', icon: 'fingerprint' },
  { id: 'engineering', name: 'Engineering & Architecture', shortName: 'Engineering', codes: ['SEA', 'TDA', 'AAT', 'IAO'], color: '#f59e0b', icon: 'cog' },
  { id: 'system-mgmt', name: 'System Management & Configuration', shortName: 'System Mgmt', codes: ['CFG', 'CHG', 'MNT', 'CAP'], color: '#8b5cf6', icon: 'settings' },
]

export function mapDomainStatsToSuperDomains(
  byDomain: Array<{ domain: string; count: number | string }>
): Array<{ name: string; shortName: string; count: number; color: string }> {
  const aggregated = new Map<string, { name: string; shortName: string; count: number; color: string }>()
  SUPER_DOMAINS.forEach((sd) => {
    aggregated.set(sd.id, { name: sd.name, shortName: sd.shortName, count: 0, color: sd.color })
  })
  byDomain.forEach((item) => {
    const domainName = item.domain ?? ''
    for (const sd of SUPER_DOMAINS) {
      for (const code of sd.codes) {
        if (domainName.toUpperCase().includes(code) || domainName.toUpperCase().startsWith(code)) {
          const current = aggregated.get(sd.id)!
          current.count += Number(item.count) || 0
          break
        }
      }
    }
  })
  return Array.from(aggregated.values()).sort((a, b) => b.count - a.count)
}

/** Returns all super domains with counts (including 0). Use for dashboards that must show every domain. */
export function getAllSuperDomainsWithCounts(): Array<{ name: string; shortName: string; count: number; color: string }> {
  return SUPER_DOMAINS.map((sd) => ({
    name: sd.name,
    shortName: sd.shortName,
    count: 0,
    color: sd.color,
  }))
}
