'use client'

import { toast } from 'sonner'
import {
  formatCreditErrorMessage,
  isCreditLimitError,
  isCreditRelatedError as isCreditRelatedErrorFromConstants,
  isOrgSubscriptionCreditError,
} from '@/lib/credit-constants'
import { formatUserFacingErrorMessage } from '@/lib/user-facing-error-messages'

/** Minimum visible time for credit / subscription billing error toasts. */
export const CREDIT_ERROR_TOAST_DURATION_MS = 3000

export type CreditErrorToastOptions = {
  title?: string
  organizationName?: string | null
}

export function isCreditRelatedError(message: string | undefined): boolean {
  return isCreditRelatedErrorFromConstants(message)
}

export function creditErrorToastTitle(rawMessage: string): string {
  if (isCreditLimitError(rawMessage)) return 'No credits remaining'
  if (isOrgSubscriptionCreditError(rawMessage)) return 'Organization not linked'
  return 'Credit error'
}

/**
 * Shows a destructive toast for credit limit or org subscription billing errors (Sonner, ≥3s).
 */
export function showCreditErrorToast(
  message: string | undefined,
  options?: CreditErrorToastOptions,
): void {
  const raw = formatUserFacingErrorMessage((message ?? '').trim(), {
    organizationName: options?.organizationName,
  })
  const description = formatCreditErrorMessage(raw, {
    organizationName: options?.organizationName,
  })
  toast.error(options?.title ?? creditErrorToastTitle(raw), {
    description,
    duration: CREDIT_ERROR_TOAST_DURATION_MS,
  })
}

/**
 * If `message` is credit-related, shows {@link showCreditErrorToast} and returns true.
 */
export function notifyCreditError(
  message: string | undefined,
  options?: CreditErrorToastOptions,
): boolean {
  if (!message || !isCreditRelatedError(message)) return false
  showCreditErrorToast(message, options)
  return true
}
