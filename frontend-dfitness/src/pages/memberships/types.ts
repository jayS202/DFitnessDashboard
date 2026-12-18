import type { PlanDurationUnit } from '@/pages/plans/types'

export type MembershipPaymentStatus = 'pending_payment' | 'paid' | 'cancelled'

export type MembershipDisplayStatus =
  | 'Active'
  | 'Expiring soon'
  | 'Upcoming'
  | 'Pending payment'
  | 'Expired'
  | 'Cancelled'

/** Mirrors the memberships table. Plan values are immutable snapshots. */
export type GymMembership = {
  id: string
  memberId: string
  planId: string
  planName: string
  durationValue: number
  durationUnit: PlanDurationUnit
  pricePaise: number
  startDate: string
  endDate: string
  status: MembershipPaymentStatus
  overlapAcknowledged: boolean
  paidAt: string | null
  cancelledAt: string | null
  cancellationReason: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export type CreateMembershipInput = {
  memberId: string
  planId: string
  startDate: string
  overlapAcknowledged: boolean
  notes: string
}

export function formatMembershipDuration(value: number, unit: PlanDurationUnit): string {
  return `${value} ${value === 1 ? unit : `${unit}s`}`
}

function dateParts(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) throw new Error('Enter a valid membership start date.')
  return { year, month, day }
}

function formatUtcDate(date: Date) {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** End date is inclusive: add the selected duration, then subtract one day. */
export function calculateMembershipEndDate(
  startDate: string,
  durationValue: number,
  durationUnit: PlanDurationUnit,
): string {
  if (!Number.isInteger(durationValue) || durationValue <= 0) {
    throw new Error('Membership duration must be a positive whole number.')
  }

  const { year, month, day } = dateParts(startDate)
  const target = new Date(Date.UTC(year, month - 1, day))

  if (durationUnit === 'day') {
    target.setUTCDate(target.getUTCDate() + durationValue)
  } else {
    const targetMonthIndex = month - 1 + (durationUnit === 'month' ? durationValue : durationValue * 12)
    const targetYear = year + Math.floor(targetMonthIndex / 12)
    const targetMonth = targetMonthIndex % 12
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
    target.setUTCFullYear(targetYear, targetMonth, Math.min(day, lastDay))
  }

  target.setUTCDate(target.getUTCDate() - 1)
  return formatUtcDate(target)
}

export function getMembershipDisplayStatus(
  membership: Pick<GymMembership, 'status' | 'startDate' | 'endDate'>,
  today: string,
): MembershipDisplayStatus {
  if (membership.status === 'cancelled') return 'Cancelled'
  if (membership.status === 'pending_payment') return 'Pending payment'
  if (membership.startDate > today) return 'Upcoming'
  if (membership.endDate < today) return 'Expired'

  const todayUtc = Date.parse(`${today}T00:00:00Z`)
  const endUtc = Date.parse(`${membership.endDate}T00:00:00Z`)
  const daysRemaining = Math.round((endUtc - todayUtc) / 86_400_000)
  return daysRemaining <= 7 ? 'Expiring soon' : 'Active'
}
