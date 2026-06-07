export type NotificationInboxDateGroup = "today" | "yesterday" | "last_week" | "earlier"

const GROUP_LABELS: Record<NotificationInboxDateGroup, string> = {
  today: "Today",
  yesterday: "Yesterday",
  last_week: "Last week",
  earlier: "Earlier",
}

const GROUP_ORDER: NotificationInboxDateGroup[] = ["today", "yesterday", "last_week", "earlier"]

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function getNotificationInboxDateGroup(receivedAt: string): NotificationInboxDateGroup {
  const date = new Date(receivedAt)
  if (Number.isNaN(date.getTime())) return "earlier"

  const todayStart = startOfLocalDay(new Date())
  const itemStart = startOfLocalDay(date)
  const diffDays = Math.floor((todayStart.getTime() - itemStart.getTime()) / 86_400_000)

  if (diffDays === 0) return "today"
  if (diffDays === 1) return "yesterday"
  if (diffDays >= 2 && diffDays <= 7) return "last_week"
  return "earlier"
}

export function groupNotificationsByDate<T extends { receivedAt: string }>(
  items: T[],
): { group: NotificationInboxDateGroup; label: string; items: T[] }[] {
  const buckets = new Map<NotificationInboxDateGroup, T[]>()

  for (const item of items) {
    const group = getNotificationInboxDateGroup(item.receivedAt)
    const list = buckets.get(group) ?? []
    list.push(item)
    buckets.set(group, list)
  }

  return GROUP_ORDER.filter((group) => (buckets.get(group)?.length ?? 0) > 0).map((group) => ({
    group,
    label: GROUP_LABELS[group],
    items: buckets.get(group)!,
  }))
}
