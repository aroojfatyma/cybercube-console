"use client"

import Link from "next/link"
import { useMemo } from "react"
import { Bell, CheckCheck, Trash2, ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  markAllRead,
  markAsRead,
  markAsUnread,
  removeNotification,
  type NotificationItem,
} from "@/store/slices/notificationsSlice"
import { NOTIFICATION_MESSAGE_TEMPLATES } from "@/types/notification-center"
import { cn } from "@/lib/utils"

const POPOVER_MAX_ITEMS = 15

/** Normalize event name for matching template (e.g. "New issue identified" -> "new issue") */
function normalizeEventKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+(detected|identified)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** Get in-app message from template for this notification, with variables substituted */
function getMessageForNotification(item: NotificationItem): string | null {
  const platform = item.platform
  const eventName = item.eventName ?? item.title ?? ""
  if (!platform || !eventName) return null

  const key = normalizeEventKey(eventName)
  const template = NOTIFICATION_MESSAGE_TEMPLATES.find((t) => {
    if (t.product !== platform) return false
    const tKey = normalizeEventKey(t.event)
    return tKey === key || tKey.includes(key) || key.includes(tKey)
  })
  if (!template) return null

  let msg = template.message
  const org = item.organizationName ?? ""
  const subId = item.subjectIdOrUrl ?? ""

  msg = msg.replace(/\{org_name\}/g, org || "—")
  msg = msg.replace(/\{severity\}/g, "High")
  msg = msg.replace(/\{incident_id\}/g, subId || "—")
  msg = msg.replace(/\{issue_id\}/g, subId || "—")
  msg = msg.replace(/\{user_name\}/g, "A user")
  msg = msg.replace(/\{source\}/g, "scan")
  msg = msg.replace(/\{attack_category\}/g, "—")
  msg = msg.replace(/\{industry\}/g, "—")
  msg = msg.replace(/\{country\}/g, "—")

  return msg
}

/** Dummy notifications for demo when store is empty */
const DUMMY_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "dummy-1",
    receivedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    read: false,
    platform: "CubeX",
    eventName: "New incident detected",
    organizationName: "Northwind Holdings",
    subjectType: "Incident",
    subjectIdOrUrl: "INC-2041",
  },
  {
    id: "dummy-2",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    read: false,
    platform: "CubeSight",
    eventName: "New issue identified",
    organizationName: "Contoso Ltd",
    subjectType: "Issue",
    subjectIdOrUrl: "ISS-882",
  },
  {
    id: "dummy-3",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    read: true,
    platform: "CubeX",
    eventName: "Takedown completed",
    organizationName: "Northwind Holdings",
    subjectType: "Takedown",
    subjectIdOrUrl: "TD-119",
  },
  {
    id: "dummy-4",
    receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    read: true,
    platform: "CubeSight",
    eventName: "Issue resolved",
    organizationName: "Contoso Ltd",
    subjectType: "Issue",
    subjectIdOrUrl: "ISS-875",
  },
]

export function NotificationInboxPopover() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.notifications?.items ?? [])
  const unreadCount = useAppSelector((s) => s.notifications?.unreadCount ?? 0)

  const { displayItems, displayUnreadCount, isDummy } = useMemo(() => {
    if (items.length > 0) {
      return {
        displayItems: items.slice(0, POPOVER_MAX_ITEMS),
        displayUnreadCount: unreadCount,
        isDummy: false,
      }
    }
    return {
      displayItems: DUMMY_NOTIFICATIONS,
      displayUnreadCount: DUMMY_NOTIFICATIONS.filter((n) => !n.read).length,
      isDummy: true,
    }
  }, [items, unreadCount])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 shrink-0"
          aria-label={displayUnreadCount > 0 ? `${displayUnreadCount} unread notifications` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {displayUnreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
              {displayUnreadCount > 99 ? "99+" : displayUnreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[380px] p-0" align="end" sideOffset={8}>
        <div className="border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm">Notifications</h3>
            {displayUnreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => !isDummy && dispatch(markAllRead())}
              >
                <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>
        </div>
        <ScrollArea className="h-[min(60vh,320px)]">
          <div className="p-2">
            {displayItems.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No notifications yet.
              </div>
            ) : (
              <ul className="space-y-0.5">
                {displayItems.map((item) => (
                  <PopoverNotificationRow
                    key={item.id}
                    item={item}
                    isDummy={isDummy}
                    onMarkRead={() => !isDummy && dispatch(markAsRead(item.id))}
                    onMarkUnread={() => !isDummy && dispatch(markAsUnread(item.id))}
                    onDelete={() => !isDummy && dispatch(removeNotification(item.id))}
                  />
                ))}
              </ul>
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-2">
          <Button variant="ghost" size="sm" className="w-full justify-center text-xs" asChild>
            <Link href="/global-settings/notifications">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              Notification settings
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function PopoverNotificationRow({
  item,
  isDummy,
  onMarkRead,
  onMarkUnread,
  onDelete,
}: {
  item: NotificationItem
  isDummy?: boolean
  onMarkRead: () => void
  onMarkUnread: () => void
  onDelete: () => void
}) {
  const platform = item.platform ?? null
  const title = item.eventName ?? item.title ?? "Notification"
  const org = item.organizationName ?? ""
  const time = item.receivedAt
    ? new Date(item.receivedAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })
    : ""
  const message = getMessageForNotification(item)

  return (
    <li
      className={cn(
        "group rounded-md px-2 py-2 transition-colors hover:bg-muted/50",
        !item.read && "bg-primary/5"
      )}
    >
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {platform && (
              <Badge variant={platform === "CubeX" ? "default" : "secondary"} className="text-[10px] font-normal shrink-0">
                {platform}
              </Badge>
            )}
            <span className={cn("text-sm font-medium truncate", !item.read && "text-foreground")}>
              {title}
            </span>
          </div>
          {message && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              {message}
            </p>
          )}
          {time && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {time}
            </p>
          )}
        </div>
        {!isDummy && (
          <div className="flex shrink-0 items-start gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {item.read ? (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onMarkUnread} aria-label="Mark unread">
                <CheckCheck className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onMarkRead} aria-label="Mark read">
                <CheckCheck className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={onDelete} aria-label="Delete">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    </li>
  )
}
