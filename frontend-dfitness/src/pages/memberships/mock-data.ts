import { initialMembers } from '@/pages/members/mock-data'
import { initialPlans } from '@/pages/plans/mock-data'
import type { GymMembership } from './types'

// Seed legacy member-level membership summaries into the normalized membership list.
// This is demonstration data only; the API will become the source of truth later.
export const initialMemberships: GymMembership[] = initialMembers.flatMap((member) => {
  if (!member.membership) return []

  const plan = initialPlans.find((item) => item.name === member.membership?.planName)
  const durationMatch = /^(\d+)\s+(day|month|year)s?$/i.exec(member.membership.durationLabel)
  const durationValue = plan?.durationValue ?? Number(durationMatch?.[1] ?? 1)
  const durationUnit = plan?.durationUnit ?? (durationMatch?.[2]?.toLowerCase() as 'day' | 'month' | 'year' | undefined) ?? 'month'
  const paidAt = member.payments.find((payment) => payment.status === 'succeeded')?.paidAt ?? null

  return [{
    id: member.membership.id,
    memberId: member.id,
    planId: plan?.id ?? 'legacy-plan-unavailable',
    planName: member.membership.planName,
    durationValue,
    durationUnit,
    pricePaise: member.membership.pricePaise,
    startDate: member.membership.startDate,
    endDate: member.membership.endDate,
    status: member.membership.status,
    overlapAcknowledged: false,
    paidAt,
    cancelledAt: null,
    cancellationReason: null,
    notes: '',
    createdAt: paidAt ?? `${member.membership.startDate}T00:00:00.000Z`,
    updatedAt: paidAt ?? `${member.membership.startDate}T00:00:00.000Z`,
  }]
})
