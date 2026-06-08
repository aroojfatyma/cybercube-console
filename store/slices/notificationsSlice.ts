import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { NotifyPayload } from '@/types/notifications-socket'
import { PLATFORM_TO_LABEL, type NotificationPlatform } from '@/types/notification-center'

const MAX_RECENT = 50

export type NotificationItem = NotifyPayload & {
  id: string
  receivedAt: string
  read: boolean
  /** Notification Center inbox fields (when present) */
  platform?: NotificationPlatform
  eventName?: string
  /** Backend eventKey for template lookup (e.g. HIGH_SEVERITY_INCIDENT) */
  eventKey?: string
  /** Organization ID from API (numeric); resolve to organizationName via me/organizations list */
  orgId?: number
  organizationName?: string
  subjectType?: string
  subjectIdOrUrl?: string
  /** API payload for variable substitution (e.g. severity, status, source) */
  payload?: Record<string, unknown>
  deepLink?: string
}

type NotificationsState = {
  items: NotificationItem[]
  unreadCount: number
}

const initialState: NotificationsState = {
  items: [],
  unreadCount: 0,
}

export const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (state, action: PayloadAction<NotifyPayload & Partial<Pick<NotificationItem, 'platform' | 'eventName' | 'organizationName' | 'subjectType' | 'subjectIdOrUrl' | 'deepLink'>>>) => {
      const payload = action.payload
      const payloadId = typeof payload.id === 'string' ? payload.id : `n-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
      const payloadPlatform =
        typeof payload.platform === 'string'
          ? (PLATFORM_TO_LABEL[payload.platform] ?? payload.platform) as NotificationPlatform
          : payload.platform
      const payloadOrgId = typeof payload.orgId === 'number' ? payload.orgId : undefined
      const payloadReceivedAt =
        typeof payload.receivedAt === 'string'
          ? payload.receivedAt
          : payload.timestamp ?? new Date().toISOString()
      const payloadRead = payload.read === true

      const item: NotificationItem = {
        ...payload,
        id: payloadId,
        receivedAt: payloadReceivedAt,
        read: payloadRead,
        platform: payloadPlatform,
        orgId: payloadOrgId,
      }
      state.items = [item, ...state.items.filter((existing) => existing.id !== item.id)].slice(0, MAX_RECENT)
      if (!payloadRead) {
        state.unreadCount += 1
      }
    },
    markAllRead: (state) => {
      state.items.forEach((i) => { i.read = true })
      state.unreadCount = 0
    },
    markAsRead: (state, action: PayloadAction<string>) => {
      const item = state.items.find((i) => i.id === action.payload)
      if (item && !item.read) {
        item.read = true
        state.unreadCount = Math.max(0, state.unreadCount - 1)
      }
    },
    markAsUnread: (state, action: PayloadAction<string>) => {
      const item = state.items.find((i) => i.id === action.payload)
      if (item && item.read) {
        item.read = false
        state.unreadCount += 1
      }
    },
    removeNotification: (state, action: PayloadAction<string>) => {
      const item = state.items.find((i) => i.id === action.payload)
      if (item) {
        if (!item.read) state.unreadCount = Math.max(0, state.unreadCount - 1)
        state.items = state.items.filter((i) => i.id !== action.payload)
      }
    },
    /** Replace items and unread count (e.g. after fetching inbox from API) */
    setNotifications: (state, action: PayloadAction<{ items: NotificationItem[]; unreadCount: number }>) => {
      state.items = action.payload.items.slice(0, MAX_RECENT)
      state.unreadCount = action.payload.unreadCount
    },
    clearNotifications: () => initialState,
  },
})

export const {
  addNotification,
  markAllRead,
  markAsRead,
  markAsUnread,
  removeNotification,
  setNotifications,
  clearNotifications,
} = notificationsSlice.actions
export default notificationsSlice.reducer
