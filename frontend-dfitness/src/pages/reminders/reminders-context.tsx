import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useMembers } from '@/pages/members/members-context'
import { getGymToday } from '@/pages/members/types'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { useSettings } from '@/pages/settings/settings-context'
import type { GymReminder, ReminderDeliveryOutcome } from './types'

type RemindersContextValue = {
  reminders: GymReminder[]
  rescheduleReminder: (id: string, reminderDate: string) => void
  simulateSend: (id: string) => void
  simulateDelivery: (id: string, outcome: ReminderDeliveryOutcome, failureReason?: string) => void
  queueReminder: (id: string) => void
  skipReminder: (id: string, reason: string) => void
}

const RemindersContext = createContext<RemindersContextValue | null>(null)
const TEMPLATE_NAME = 'membership_expiry_reminder'

function addDays(value: string, amount: number): string {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + amount))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function buildReminder(membershipId: string, reminderDate: string, phone: string, eligible: boolean, reason: string | null): GymReminder {
  const now = new Date().toISOString()
  return {
    id: `rem-${crypto.randomUUID()}`,
    membershipId,
    reminderDate,
    phone,
    templateName: TEMPLATE_NAME,
    provider: null,
    providerMessageId: null,
    status: eligible ? 'queued' : 'skipped',
    attempts: 0,
    lastAttemptAt: null,
    sentAt: null,
    deliveredAt: null,
    failureReason: null,
    skipReason: eligible ? null : reason,
    createdAt: now,
    updatedAt: now,
  }
}

function createInitialReminders(
  memberships: ReturnType<typeof useMemberships>['memberships'],
  members: ReturnType<typeof useMembers>['members'],
  reminderDaysBefore: number,
): GymReminder[] {
  const today = getGymToday()
  return memberships
    .filter((membership) => membership.status === 'paid' && membership.endDate >= today)
    .map((membership) => {
      const member = members.find((item) => item.id === membership.memberId)
      const eligible = Boolean(member && !member.archivedAt && member.whatsappOptIn)
      const reason = !member
        ? 'Member record could not be found.'
        : member.archivedAt
          ? 'Member is archived.'
          : !member.whatsappOptIn
            ? 'Member has not opted in to WhatsApp messages.'
            : null
      return buildReminder(
        membership.id,
        addDays(membership.endDate, -reminderDaysBefore),
        member?.phone ?? '',
        eligible,
        reason,
      )
    })
}

export function RemindersProvider({ children }: { children: ReactNode }) {
  const { members } = useMembers()
  const { memberships } = useMemberships()
  const { settings } = useSettings()
  const [reminders, setReminders] = useState<GymReminder[]>(() => createInitialReminders(memberships, members, settings.reminderDaysBefore))

  // New memberships enter the reminder queue only after payment is confirmed.
  // The unique membershipId rule prevents duplicate expiry reminders.
  useEffect(() => {
    const today = getGymToday()
    setReminders((current) => {
      const existingMembershipIds = new Set(current.map((item) => item.membershipId))
      const additions = memberships
        .filter((membership) =>
          membership.status === 'paid' &&
          membership.endDate >= today &&
          !existingMembershipIds.has(membership.id),
        )
        .map((membership) => {
          const member = members.find((item) => item.id === membership.memberId)
          const eligible = Boolean(member && !member.archivedAt && member.whatsappOptIn)
          const reason = !member
            ? 'Member record could not be found.'
            : member.archivedAt
              ? 'Member is archived.'
              : !member.whatsappOptIn
                ? 'Member has not opted in to WhatsApp messages.'
                : null
          return buildReminder(
            membership.id,
            addDays(membership.endDate, -settings.reminderDaysBefore),
            member?.phone ?? '',
            eligible,
            reason,
          )
        })
      return additions.length ? [...additions, ...current] : current
    })
  }, [members, memberships, settings.reminderDaysBefore])

  const rescheduleReminder = useCallback((id: string, reminderDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reminderDate)) {
      throw new Error('Choose a valid reminder date.')
    }
    setReminders((current) => current.map((item) =>
      item.id === id && (item.status === 'queued' || item.status === 'failed')
        ? { ...item, reminderDate, status: 'queued', failureReason: null, skipReason: null, updatedAt: new Date().toISOString() }
        : item,
    ))
  }, [])

  const simulateSend = useCallback((id: string) => {
    const reminder = reminders.find((item) => item.id === id)
    if (!reminder) throw new Error('Reminder record not found.')
    if (reminder.status !== 'queued') throw new Error('Only queued reminders can be sent.')
    const membership = memberships.find((item) => item.id === reminder.membershipId)
    const member = membership ? members.find((item) => item.id === membership.memberId) : undefined
    if (!membership || membership.status !== 'paid') throw new Error('Only paid memberships can receive expiry reminders.')
    if (!member || member.archivedAt) throw new Error('The member is unavailable or archived.')
    if (!member.whatsappOptIn) throw new Error('The member has not opted in to WhatsApp messages.')

    const now = new Date().toISOString()
    setReminders((current) => current.map((item) => item.id === id
      ? {
          ...item,
          phone: member.phone,
          templateName: item.templateName ?? TEMPLATE_NAME,
          provider: 'demo',
          providerMessageId: `demo-message-${crypto.randomUUID()}`,
          status: 'sent',
          attempts: item.attempts + 1,
          lastAttemptAt: now,
          sentAt: now,
          failureReason: null,
          skipReason: null,
          updatedAt: now,
        }
      : item,
    ))
  }, [members, memberships, reminders])

  const simulateDelivery = useCallback((id: string, outcome: ReminderDeliveryOutcome, failureReason = '') => {
    const existing = reminders.find((item) => item.id === id)
    if (!existing) throw new Error('Reminder record not found.')
    if (outcome === 'read') {
      if (existing.status !== 'delivered') throw new Error('Only delivered demo reminders can be marked as read.')
    } else if (existing.status !== 'sent') {
      throw new Error('Only sent demo reminders can receive a delivery result.')
    }
    const now = new Date().toISOString()
    setReminders((current) => current.map((item) => item.id === id
      ? {
          ...item,
          status: outcome,
          deliveredAt: outcome === 'delivered' ? now : outcome === 'read' ? (item.deliveredAt ?? now) : null,
          failureReason: outcome === 'failed' ? (failureReason.trim() || 'The demo provider reported a delivery failure.') : null,
          updatedAt: now,
        }
      : item,
    ))
  }, [reminders])

  const queueReminder = useCallback((id: string) => {
    const reminder = reminders.find((item) => item.id === id)
    if (!reminder) throw new Error('Reminder record not found.')
    const membership = memberships.find((item) => item.id === reminder.membershipId)
    const member = membership ? members.find((item) => item.id === membership.memberId) : undefined
    if (!membership || membership.status !== 'paid') throw new Error('Only paid memberships can be queued for expiry reminders.')
    if (!member || member.archivedAt) throw new Error('The member is unavailable or archived.')
    if (!member.whatsappOptIn) throw new Error('The member must opt in to WhatsApp messages before a reminder can be queued.')
    if (reminder.status !== 'failed' && reminder.status !== 'skipped') throw new Error('Only failed or skipped reminders can be queued again.')
    const now = new Date().toISOString()
    setReminders((current) => current.map((item) => item.id === id
      ? { ...item, status: 'queued', phone: member.phone, failureReason: null, skipReason: null, updatedAt: now }
      : item,
    ))
  }, [members, memberships, reminders])

  const skipReminder = useCallback((id: string, reason: string) => {
    const existing = reminders.find((item) => item.id === id)
    if (!existing) throw new Error('Reminder record not found.')
    if (existing.status !== 'queued' && existing.status !== 'failed') {
      throw new Error('Only queued or failed reminders can be skipped.')
    }
    const now = new Date().toISOString()
    setReminders((current) => current.map((item) => item.id === id
      ? { ...item, status: 'skipped', skipReason: reason.trim() || 'Skipped by gym owner.', failureReason: null, updatedAt: now }
      : item,
    ))
  }, [reminders])

  const value = useMemo(
    () => ({ reminders, rescheduleReminder, simulateSend, simulateDelivery, queueReminder, skipReminder }),
    [reminders, rescheduleReminder, simulateSend, simulateDelivery, queueReminder, skipReminder],
  )

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>
}

export function useReminders() {
  const context = useContext(RemindersContext)
  if (!context) throw new Error('useReminders must be used within RemindersProvider')
  return context
}
