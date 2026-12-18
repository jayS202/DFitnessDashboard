import { initialMembers } from '@/pages/members/mock-data'
import { initialMemberships } from '@/pages/memberships/mock-data'
import type { GymPayment } from './types'

// Seed demonstration transactions from the existing member/membership fixtures.
// All monetary values remain in paise, consistent with the project-level DBML note.
export const initialPayments: GymPayment[] = initialMemberships.map((membership, index) => {
  const member = initialMembers.find((item) => item.id === membership.memberId)
  const memberPayment = member?.payments[0] ?? null
  const status = memberPayment?.status ?? (
    membership.status === 'paid' ? 'succeeded' :
    membership.status === 'cancelled' ? 'cancelled' : 'pending'
  )
  const method = memberPayment?.method ?? (status === 'pending' ? 'online_link' : 'cash')
  const createdAt = membership.createdAt

  return {
    id: memberPayment?.id ?? `PAY-${String(index + 1).padStart(4, '0')}`,
    membershipId: membership.id,
    amountPaise: memberPayment?.amountPaise ?? membership.pricePaise,
    currency: 'INR',
    method,
    status,
    provider: method === 'online_link' ? 'demo' : null,
    providerLinkId: null,
    providerPaymentId: null,
    paymentLinkUrl: null,
    linkExpiresAt: null,
    paidAt: memberPayment?.paidAt ?? (status === 'succeeded' ? membership.paidAt : null),
    failureReason: null,
    reference: memberPayment?.reference ?? null,
    notes: '',
    createdAt,
    updatedAt: membership.updatedAt,
  }
})
