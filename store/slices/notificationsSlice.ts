import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import type { NotifyPayload } from '@/types/notifications-socket'

const MAX_RECENT = 50

export type NotificationItem = NotifyPayload & {
  id: string
  receivedAt: string
  read: boolean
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
    addNotification: (state, action: PayloadAction<NotifyPayload>) => {
      const payload = action.payload
      const item: NotificationItem = {
        ...payload,
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        receivedAt: payload.timestamp ?? new Date().toISOString(),
        read: false,
      }
      state.items = [item, ...state.items].slice(0, MAX_RECENT)
      state.unreadCount += 1
    },
    markAllRead: (state) => {
      state.items.forEach((i) => { i.read = true })
      state.unreadCount = 0
    },
    clearNotifications: () => initialState,
  },
})

export const { addNotification, markAllRead, clearNotifications } = notificationsSlice.actions
export default notificationsSlice.reducer
