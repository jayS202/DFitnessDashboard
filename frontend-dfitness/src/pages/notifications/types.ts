export type NotificationType =
  | 'payment_succeeded'
  | 'payment_failed'
  | 'payment_link_expired'
  | 'late_payment_review'
  | 'reminder_failed'

/** Mirrors owner_notifications; a null readAt value means unread. */
export type OwnerNotification = {
  id: string
  type: NotificationType
  title: string
  message: string
  memberId: string | null
  membershipId: string | null
  paymentId: string | null
  reminderId: string | null
  readAt: string | null
  createdAt: string
}

export const notificationTypeLabels: Record<NotificationType, string> = {
  payment_succeeded: 'Payment succeeded',
  payment_failed: 'Payment failed',
  payment_link_expired: 'Payment link expired',
  late_payment_review: 'Late payment review',
  reminder_failed: 'Reminder failed',
}
