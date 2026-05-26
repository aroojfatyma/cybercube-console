export type DnsNotifyAlertType = "recordChanges" | "checkFailures" | "warnings"

export type DnsNotifySubscription = {
  id: string
  organizationId: number
  monitorId: number | "all"
  email: string
  alertTypes: DnsNotifyAlertType[]
  additionalEmails: string[]
  note: string
  createdAt: string
  updatedAt: string
}

const storageKey = (organizationId: number) => `dns-notify-subscriptions:${organizationId}`

export function loadDnsNotifySubscriptions(organizationId: number): DnsNotifySubscription[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(storageKey(organizationId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as DnsNotifySubscription[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function upsertDnsNotifySubscription(
  organizationId: number,
  entry: Omit<DnsNotifySubscription, "id" | "createdAt" | "updatedAt"> & { id?: string },
): DnsNotifySubscription {
  const now = new Date().toISOString()
  const existing = loadDnsNotifySubscriptions(organizationId)
  const id = entry.id ?? `dns-notify-${Date.now()}`
  const previous = existing.find((item) => item.id === id)
  const next: DnsNotifySubscription = {
    id,
    organizationId: entry.organizationId,
    monitorId: entry.monitorId,
    email: entry.email.trim(),
    alertTypes: entry.alertTypes,
    additionalEmails: entry.additionalEmails,
    note: entry.note.trim(),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  }
  const merged = previous ? existing.map((item) => (item.id === id ? next : item)) : [...existing, next]
  window.localStorage.setItem(storageKey(organizationId), JSON.stringify(merged))
  return next
}

export function findDnsNotifySubscription(
  organizationId: number,
  monitorId: number | "all",
  email: string,
): DnsNotifySubscription | undefined {
  const normalized = email.trim().toLowerCase()
  return loadDnsNotifySubscriptions(organizationId).find(
    (item) => item.monitorId === monitorId && item.email.toLowerCase() === normalized,
  )
}

export function parseAdditionalEmails(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\s,;]+/)
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  )
}

export const DNS_NOTIFY_ALERT_OPTIONS: { id: DnsNotifyAlertType; label: string; description: string }[] = [
  {
    id: "recordChanges",
    label: "DNS record changes",
    description: "When monitored answers are added, removed, or modified.",
  },
  {
    id: "checkFailures",
    label: "Check failures",
    description: "When a resolver check errors or times out.",
  },
  {
    id: "warnings",
    label: "Warnings",
    description: "When a check completes with a warning status.",
  },
]
