import type { PaymentMethod, PaymentState } from '@/pages/members/types'

/** Frontend payment model. Money is consistently represented in paise. */
export type GymPayment = {
  id: string
  membershipId: string
  amountPaise: number
  currency: 'INR'
  method: PaymentMethod
  status: PaymentState
  provider: string | null
  providerLinkId: string | null
  providerPaymentId: string | null
  paymentLinkUrl: string | null
  linkExpiresAt: string | null
  paidAt: string | null
  failureReason: string | null
  reference: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type CreatePaymentInput = {
  membershipId: string
  method: PaymentMethod
  reference: string
  notes: string
}

export type PendingPaymentOutcome = 'succeeded' | 'failed' | 'expired' | 'cancelled'

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank transfer',
  cheque: 'Cheque',
  other: 'Other',
  online_link: 'Online payment link',
}

export const paymentStatusLabels: Record<PaymentState, string> = {
  pending: 'Pending',
  succeeded: 'Succeeded',
  failed: 'Failed',
  expired: 'Expired',
  cancelled: 'Cancelled',
}

export function formatPaymentDateTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

export function getPaymentMonth(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  return year && month ? `${year}-${month}` : null
}
