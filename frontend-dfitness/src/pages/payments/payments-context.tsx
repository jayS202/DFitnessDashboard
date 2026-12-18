import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useMembers } from '@/pages/members/members-context'
import type { MemberPayment } from '@/pages/members/types'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { initialPayments } from './mock-data'
import type { CreatePaymentInput, GymPayment, PendingPaymentOutcome } from './types'

type PaymentsContextValue = {
  payments: GymPayment[]
  createPayment: (input: CreatePaymentInput) => GymPayment
  updatePendingPayment: (id: string, outcome: PendingPaymentOutcome, failureReason?: string) => void
}

const PaymentsContext = createContext<PaymentsContextValue | null>(null)

function toMemberPayment(payment: GymPayment): MemberPayment {
  return {
    id: payment.id,
    amountPaise: payment.amountPaise,
    method: payment.method,
    status: payment.status,
    paidAt: payment.paidAt,
    reference: payment.reference,
  }
}

export function PaymentsProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<GymPayment[]>(initialPayments)
  const { members, setMembers } = useMembers()
  const { memberships, markMembershipPaid } = useMemberships()

  const syncMemberPayment = useCallback((payment: GymPayment) => {
    const membership = memberships.find((item) => item.id === payment.membershipId)
    if (!membership) return

    const memberPayment = toMemberPayment(payment)
    setMembers((current) => current.map((member) => {
      if (member.id !== membership.memberId) return member
      const hasPayment = member.payments.some((item) => item.id === payment.id)
      const nextPayments = hasPayment
        ? member.payments.map((item) => item.id === payment.id ? memberPayment : item)
        : [...member.payments, memberPayment]

      return { ...member, payments: nextPayments }
    }))
  }, [memberships, setMembers])

  const createPayment = useCallback((input: CreatePaymentInput) => {
    const membership = memberships.find((item) => item.id === input.membershipId)
    if (!membership) throw new Error('Select a valid membership.')
    if (membership.status !== 'pending_payment') {
      throw new Error('Only memberships awaiting payment can receive a payment record.')
    }

    const member = members.find((item) => item.id === membership.memberId)
    if (!member || member.archivedAt) {
      throw new Error('The member is unavailable or archived.')
    }

    const existingBlockingPayment = payments.some((item) =>
      item.membershipId === membership.id && (item.status === 'pending' || item.status === 'succeeded'),
    )
    if (existingBlockingPayment) {
      throw new Error('This membership already has a pending or successful payment. Cancel the pending attempt before recording another payment.')
    }

    const now = new Date()
    const createdAt = now.toISOString()
    const id = `PAY-${crypto.randomUUID()}`
    const isOnlineLink = input.method === 'online_link'
    const payment: GymPayment = {
      id,
      membershipId: membership.id,
      // Payment amount is locked to the membership's copied plan-price snapshot.
      amountPaise: membership.pricePaise,
      currency: 'INR',
      method: input.method,
      status: isOnlineLink ? 'pending' : 'succeeded',
      provider: isOnlineLink ? 'demo' : null,
      providerLinkId: isOnlineLink ? `demo-link-${id}` : null,
      providerPaymentId: null,
      paymentLinkUrl: isOnlineLink ? `https://checkout.example.test/pay/${encodeURIComponent(id)}` : null,
      linkExpiresAt: isOnlineLink ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString() : null,
      paidAt: isOnlineLink ? null : createdAt,
      failureReason: null,
      reference: input.reference.trim() || null,
      notes: input.notes.trim(),
      createdAt,
      updatedAt: createdAt,
    }

    setPayments((current) => [payment, ...current])
    syncMemberPayment(payment)
    if (payment.status === 'succeeded') {
      markMembershipPaid(membership.id, createdAt)
    }
    return payment
  }, [markMembershipPaid, members, memberships, payments, syncMemberPayment])

  const updatePendingPayment = useCallback((id: string, outcome: PendingPaymentOutcome, failureReason = '') => {
    const existing = payments.find((item) => item.id === id)
    if (!existing) throw new Error('Payment record not found.')
    if (existing.status !== 'pending' || existing.method !== 'online_link') {
      throw new Error('Only a pending online payment link can be updated in this demonstration.')
    }
    const relatedMembership = memberships.find((item) => item.id === existing.membershipId)
    if (outcome === 'succeeded' && relatedMembership?.status !== 'pending_payment') {
      throw new Error('This membership is no longer awaiting payment, so this payment cannot be confirmed.')
    }

    const now = new Date().toISOString()
    const updated: GymPayment = {
      ...existing,
      status: outcome,
      paidAt: outcome === 'succeeded' ? now : null,
      failureReason: outcome === 'failed' ? (failureReason.trim() || 'Payment was not completed.') : null,
      updatedAt: now,
    }

    setPayments((current) => current.map((item) => item.id === id ? updated : item))
    syncMemberPayment(updated)
    if (outcome === 'succeeded') {
      markMembershipPaid(existing.membershipId, now)
    }
  }, [markMembershipPaid, memberships, payments, syncMemberPayment])

  const value = useMemo(
    () => ({ payments, createPayment, updatePendingPayment }),
    [payments, createPayment, updatePendingPayment],
  )

  return <PaymentsContext.Provider value={value}>{children}</PaymentsContext.Provider>
}

export function usePayments() {
  const context = useContext(PaymentsContext)
  if (!context) throw new Error('usePayments must be used within PaymentsProvider')
  return context
}
