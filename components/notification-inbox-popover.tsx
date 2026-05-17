"use client"

import Link from "next/link"
import { useMemo, useCallback } from "react"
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
import { apiClient } from "@/lib/api-client"
import { useNotificationInbox } from "@/hooks/use-notification-inbox"
import { useNotificationMeOrganizations } from "@/hooks/use-notification-me-organizations"
import { getMessageForNotification, getNotificationSubjectTitle } from "@/lib/notification-message"
import { resolveNotificationHref } from "@/lib/notification-link"
import { cn } from "@/lib/utils"

const POPOVER_MAX_ITEMS = 15
const POPOVER_FETCH_LIMIT = 50
const NOTIFICATIONS_PAGE_INBOX_TAB = "/global-settings/notifications?tab=inbox"

export function NotificationInboxPopover({ triggerClassName }: { triggerClassName?: string } = {}) {
  const dispatch = useAppDispatch()
  const { refetch: refetchInbox } = useNotificationInbox({
    limit: POPOVER_FETCH_LIMIT,
    refetchOnMount: false,
  })
  const { organizations: meOrgs } = useNotificationMeOrganizations()
  const items = useAppSelector((s) => s.notifications?.items ?? [])
  const unreadCount = useAppSelector((s) => s.notifications?.unreadCount ?? 0)

  const orgIdToName = useMemo(() => {
    const m = new Map<number, string>()
    for (const o of meOrgs) m.set(o.id, o.brandName)
    return m
  }, [meOrgs])

  const handleOpenChange = useCallback((open: boolean) => {
    if (open) refetchInbox()
  }, [refetchInbox])

  const handleMarkAllRead = useCallback(async () => {
    const res = await apiClient.markAllNotificationsRead()
    if (!res.error) dispatch(markAllRead())
  }, [dispatch])

  const handleMarkRead = useCallback(async (id: string) => {
    const res = await apiClient.markNotificationRead(id)
    if (!res.error) dispatch(markAsRead(id))
  }, [dispatch])

  const handleDelete = useCallback(async (id: string) => {
    const res = await apiClient.deleteNotification(id)
    if (!res.error) dispatch(removeNotification(id))
  }, [dispatch])

  const displayItems = useMemo(() => items.slice(0, POPOVER_MAX_ITEMS), [items])
  const displayUnreadCount = unreadCount

  return (
    <Popover onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative h-8 w-8 shrink-0", triggerClassName)}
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
                onClick={() => handleMarkAllRead()}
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
                    orgIdToName={orgIdToName}
                    onMarkRead={() => handleMarkRead(item.id)}
                    onMarkUnread={() => dispatch(markAsUnread(item.id))}
                    onDelete={() => handleDelete(item.id)}
                  />
                ))}
              </ul>
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-2">
          <Button variant="ghost" size="sm" className="w-full justify-center text-xs" asChild>
            <Link href={NOTIFICATIONS_PAGE_INBOX_TAB}>
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              All notifications
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function PopoverNotificationRow({
  item,
  orgIdToName,
  onMarkRead,
  onMarkUnread,
  onDelete,
}: {
  item: NotificationItem
  orgIdToName: Map<number, string>
  onMarkRead: () => void
  onMarkUnread: () => void
  onDelete: () => void
}) {
  const platform = item.platform ?? null
  const title = item.eventName ?? item.title ?? "Notification"
  const resolvedOrgName =
    (item.organizationName ||
      (item.orgId != null ? orgIdToName.get(item.orgId) : undefined)) ??
    ""
  const time = item.receivedAt
    ? new Date(item.receivedAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })
    : ""
  const message = getMessageForNotification(item, {
    organizationName: resolvedOrgName ? resolvedOrgName : undefined,
  })
  const subjectTitle = getNotificationSubjectTitle(item)
  const href = resolveNotificationHref(item)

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
          {subjectTitle && (
            <p className="text-xs font-medium text-foreground/90 mt-1 line-clamp-1">
              {subjectTitle}
            </p>
          )}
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
          {href && (
            <Button variant="link" size="sm" className="h-auto px-0 pt-1 text-xs" asChild>
              <Link
                href={href}
                onClick={() => {
                  if (!item.read) onMarkRead()
                }}
              >
                Open notification
              </Link>
            </Button>
          )}
        </div>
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
      </div>
    </li>
  )
}
