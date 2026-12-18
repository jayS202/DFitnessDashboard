export type ReminderStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped'

/** Mirrors whatsapp_reminders. Provider delivery is simulated in this frontend-only module. */
export type GymReminder = {
  id: string
  membershipId: string
  reminderDate: string
  phone: string
  templateName: string | null
  provider: string | null
  providerMessageId: string | null
  status: ReminderStatus
  attempts: number
  lastAttemptAt: string | null
  sentAt: string | null
  deliveredAt: string | null
  failureReason: string | null
  skipReason: string | null
  createdAt: string
  updatedAt: string
}

export const reminderStatusLabels: Record<ReminderStatus, string> = {
  queued: 'Queued',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Failed',
  skipped: 'Skipped',
}

export const reminderStatusStyles: Record<ReminderStatus, string> = {
  queued: 'border-sky-200 bg-sky-50 text-sky-700',
  sent: 'border-violet-200 bg-violet-50 text-violet-700',
  delivered: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  read: 'border-lime-200 bg-lime-50 text-lime-800',
  failed: 'border-rose-200 bg-rose-50 text-rose-700',
  skipped: 'border-slate-200 bg-slate-100 text-slate-600',
}

export type ReminderDeliveryOutcome = 'delivered' | 'read' | 'failed'
