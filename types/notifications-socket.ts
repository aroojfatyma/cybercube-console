/**
 * Payload shape for real-time notifications from drp-be Socket.IO /notifications namespace.
 * Backend emits via NotificationsGateway.emitToAll('notify', payload).
 */
export type NotifyPayload = {
  message?: string
  timestamp?: string
  title?: string
  type?: 'info' | 'success' | 'warning' | 'error'
  [key: string]: unknown
}
