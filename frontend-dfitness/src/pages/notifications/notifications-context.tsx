import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useMembers } from '@/pages/members/members-context'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { formatINRFromPaise } from '@/pages/members/types'
import { usePayments } from '@/pages/payments/payments-context'
import { useReminders } from '@/pages/reminders/reminders-context'
import type { NotificationType, OwnerNotification } from './types'

type NotificationsContextValue = {
  notifications: OwnerNotification[]
  markAsRead: (id: string) => void
  markAllAsRead: () => void
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

function makeNotification(
  type: NotificationType,
  title: string,
  message: string,
  related: Pick<OwnerNotification, 'memberId' | 'membershipId' | 'paymentId' | 'reminderId'>,
): OwnerNotification {
  return {
    id: `notification-${crypto.randomUUID()}`,
    type,
    title,
    message,
    ...related,
    readAt: null,
    createdAt: new Date().toISOString(),
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<OwnerNotification[]>([])
  const { payments } = usePayments()
  const { reminders } = useReminders()
  const { memberships } = useMemberships()
  const { members } = useMembers()
  const initialized = useRef(false)
  const processedEvents = useRef(new Set<string>())

  useEffect(() => {
    if (!initialized.current) {
      payments.forEach((payment) => processedEvents.current.add(`payment:${payment.id}:${payment.status}`))
      reminders.forEach((reminder) => processedEvents.current.add(`reminder:${reminder.id}:${reminder.status}`))
      initialized.current = true
      return
    }

    const created: OwnerNotification[] = []
    for (const payment of payments) {
      const eventKey = `payment:${payment.id}:${payment.status}`
      if (processedEvents.current.has(eventKey)) continue
      processedEvents.current.add(eventKey)
      if (payment.status === 'pending' || payment.status === 'cancelled') continue

      const membership = memberships.find((item) => item.id === payment.membershipId)
      const member = membership ? members.find((item) => item.id === membership.memberId) : undefined
      const memberName = member?.fullName ?? 'A member'
      const amount = formatINRFromPaise(payment.amountPaise)

      if (payment.status === 'succeeded') {
        created.push(makeNotification(
          'payment_succeeded',
          'Payment received',
          `${amount} was recorded successfully for ${memberName}.`,
          { memberId: member?.id ?? null, membershipId: membership?.id ?? null, paymentId: payment.id, reminderId: null },
        ))
      } else if (payment.status === 'failed') {
        created.push(makeNotification(
          'payment_failed',
          'Payment failed',
          `The ${amount} payment for ${memberName} failed. ${payment.failureReason ?? 'Review the payment record.'}`,
          { memberId: member?.id ?? null, membershipId: membership?.id ?? null, paymentId: payment.id, reminderId: null },
        ))
      } else if (payment.status === 'expired') {
        created.push(makeNotification(
          'payment_link_expired',
          'Payment link expired',
          `The payment link for ${memberName} expired before payment was confirmed.`,
          { memberId: member?.id ?? null, membershipId: membership?.id ?? null, paymentId: payment.id, reminderId: null },
        ))
      }
    }

    for (const reminder of reminders) {
      const eventKey = `reminder:${reminder.id}:${reminder.status}`
      if (processedEvents.current.has(eventKey)) continue
      processedEvents.current.add(eventKey)
      if (reminder.status !== 'failed') continue

      const membership = memberships.find((item) => item.id === reminder.membershipId)
      const member = membership ? members.find((item) => item.id === membership.memberId) : undefined
      created.push(makeNotification(
        'reminder_failed',
        'WhatsApp reminder failed',
        `The expiry reminder for ${member?.fullName ?? 'a member'} could not be delivered. ${reminder.failureReason ?? 'Review the reminder record.'}`,
        { memberId: member?.id ?? null, membershipId: membership?.id ?? null, paymentId: null, reminderId: reminder.id },
      ))
    }

    if (created.length) setNotifications((current) => [...created.reverse(), ...current])
  }, [payments, reminders, memberships, members])

  const markAsRead = useCallback((id: string) => {
    const now = new Date().toISOString()
    setNotifications((current) => current.map((item) => item.id === id && !item.readAt ? { ...item, readAt: now } : item))
  }, [])

  const markAllAsRead = useCallback(() => {
    const now = new Date().toISOString()
    setNotifications((current) => current.map((item) => item.readAt ? item : { ...item, readAt: now }))
  }, [])

  const value = useMemo(
    () => ({ notifications, markAsRead, markAllAsRead }),
    [notifications, markAsRead, markAllAsRead],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) throw new Error('useNotifications must be used within NotificationsProvider')
  return context
}
