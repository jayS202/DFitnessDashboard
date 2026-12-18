import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useMembers } from '@/pages/members/members-context'
import { usePlans } from '@/pages/plans/plans-context'
import { formatPlanDuration } from '@/pages/plans/types'
import type { MemberMembership } from '@/pages/members/types'
import { initialMemberships } from './mock-data'
import type { CreateMembershipInput, GymMembership } from './types'
import { calculateMembershipEndDate } from './types'

type MembershipsContextValue = {
  memberships: GymMembership[]
  createMembership: (input: CreateMembershipInput) => GymMembership
  cancelMembership: (id: string, reason: string) => void
  markMembershipPaid: (id: string, paidAt: string) => void
}

const MembershipsContext = createContext<MembershipsContextValue | null>(null)

export function MembershipsProvider({ children }: { children: ReactNode }) {
  const [memberships, setMemberships] = useState<GymMembership[]>(initialMemberships)
  const { members, setMembers } = useMembers()
  const { plans } = usePlans()

  const createMembership = useCallback((input: CreateMembershipInput) => {
    const member = members.find((item) => item.id === input.memberId)
    if (!member || member.archivedAt) {
      throw new Error('Select an existing, non-archived member.')
    }

    const plan = plans.find((item) => item.id === input.planId && item.isActive)
    if (!plan) {
      throw new Error('Select an active plan. Inactive plans cannot be used for new memberships.')
    }

    const endDate = calculateMembershipEndDate(input.startDate, plan.durationValue, plan.durationUnit)
    const overlapping = memberships.some((item) =>
      item.memberId === input.memberId &&
      item.status !== 'cancelled' &&
      item.startDate <= endDate &&
      item.endDate >= input.startDate,
    )

    if (overlapping && !input.overlapAcknowledged) {
      throw new Error('Acknowledge the overlapping membership before continuing.')
    }

    const now = new Date().toISOString()
    const membership: GymMembership = {
      id: `membership-${crypto.randomUUID()}`,
      memberId: member.id,
      planId: plan.id,
      // These are deliberately copied from the selected plan as an immutable snapshot.
      planName: plan.name,
      durationValue: plan.durationValue,
      durationUnit: plan.durationUnit,
      pricePaise: plan.pricePaise,
      startDate: input.startDate,
      endDate,
      status: 'pending_payment',
      overlapAcknowledged: input.overlapAcknowledged,
      paidAt: null,
      cancelledAt: null,
      cancellationReason: null,
      notes: input.notes.trim(),
      createdAt: now,
      updatedAt: now,
    }

    setMemberships((current) => [membership, ...current])

    const memberMembership: MemberMembership = {
      id: membership.id,
      planName: membership.planName,
      durationLabel: formatPlanDuration(membership.durationValue, membership.durationUnit),
      startDate: membership.startDate,
      endDate: membership.endDate,
      pricePaise: membership.pricePaise,
      status: 'pending_payment',
    }
    setMembers((current) => current.map((item) =>
      item.id === member.id ? { ...item, membership: memberMembership } : item,
    ))

    return membership
  }, [members, memberships, plans, setMembers])

  const cancelMembership = useCallback((id: string, reason: string) => {
    const now = new Date().toISOString()
    setMemberships((current) => current.map((item) =>
      item.id === id
        ? { ...item, status: 'cancelled', cancelledAt: now, cancellationReason: reason.trim() || null, updatedAt: now }
        : item,
    ))
    setMembers((current) => current.map((member) =>
      member.membership?.id === id
        ? { ...member, membership: { ...member.membership, status: 'cancelled' } }
        : member,
    ))
  }, [setMembers])

  const markMembershipPaid = useCallback((id: string, paidAt: string) => {
    setMemberships((current) => current.map((item) =>
      item.id === id && item.status === 'pending_payment'
        ? { ...item, status: 'paid', paidAt, updatedAt: paidAt }
        : item,
    ))
    setMembers((current) => current.map((member) =>
      member.membership?.id === id
        ? { ...member, membership: { ...member.membership, status: 'paid' } }
        : member,
    ))
  }, [setMembers])

  const value = useMemo(
    () => ({ memberships, createMembership, cancelMembership, markMembershipPaid }),
    [memberships, createMembership, cancelMembership, markMembershipPaid],
  )

  return <MembershipsContext.Provider value={value}>{children}</MembershipsContext.Provider>
}

export function useMemberships() {
  const context = useContext(MembershipsContext)
  if (!context) {
    throw new Error('useMemberships must be used within MembershipsProvider')
  }
  return context
}
