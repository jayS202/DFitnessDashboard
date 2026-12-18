export type WorkoutGoal =
  | 'weight_loss'
  | 'weight_gain'
  | 'fitness'
  | 'bodybuilding'
  | 'aerobics'
  | 'health'

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say'
export type MembershipPaymentState = 'pending_payment' | 'paid' | 'cancelled'
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque' | 'other' | 'online_link'
export type PaymentState = 'pending' | 'succeeded' | 'failed' | 'expired' | 'cancelled'
export type MembershipDisplayStatus =
  | 'Active'
  | 'Expiring soon'
  | 'Upcoming'
  | 'Pending payment'
  | 'Expired'
  | 'Cancelled'
  | 'Archived'

export type MemberPayment = {
  id: string
  amountPaise: number
  method: PaymentMethod
  status: PaymentState
  paidAt: string | null
  reference: string | null
}

export type MemberMembership = {
  id: string
  planName: string
  durationLabel: string
  startDate: string
  endDate: string
  pricePaise: number
  status: MembershipPaymentState
}

export type Member = {
  id: string
  fullName: string
  phone: string
  email: string
  dateOfBirth: string
  gender: Gender | ''
  heightCm: number | null
  weightKg: number | null
  goals: WorkoutGoal[]
  address: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelation: string
  photoPath: string | null
  healthNotes: string
  healthConsentAt: string | null
  whatsappOptIn: boolean
  whatsappOptInAt: string | null
  archivedAt: string | null
  joinedAt: string
  membership: MemberMembership | null
  payments: MemberPayment[]
}

export type MemberFormValues = {
  fullName: string
  phone: string
  email: string
  dateOfBirth: string
  gender: Gender | ''
  heightCm: string
  weightKg: string
  goals: WorkoutGoal[]
  address: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelation: string
  healthNotes: string
  healthConsent: boolean
  whatsappOptIn: boolean
}

export const workoutGoalLabels: Record<WorkoutGoal, string> = {
  weight_loss: 'Weight loss',
  weight_gain: 'Weight gain',
  fitness: 'General fitness',
  bodybuilding: 'Bodybuilding',
  aerobics: 'Aerobics',
  health: 'Health',
}

export function getGymToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function getMembershipDisplayStatus(member: Member): MembershipDisplayStatus | 'No membership' {
  if (member.archivedAt) return 'Archived'
  if (!member.membership) return 'No membership'

  const membership = member.membership
  if (membership.status === 'cancelled') return 'Cancelled'
  if (membership.status === 'pending_payment') return 'Pending payment'

  const today = getGymToday()
  if (membership.startDate > today) return 'Upcoming'
  if (membership.endDate < today) return 'Expired'

  const todayUtc = Date.parse(`${today}T00:00:00Z`)
  const endUtc = Date.parse(`${membership.endDate}T00:00:00Z`)
  const daysRemaining = Math.round((endUtc - todayUtc) / 86_400_000)
  return daysRemaining <= 7 ? 'Expiring soon' : 'Active'
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(Date.UTC(year, month - 1, day, 6)))
}

export function formatINRFromPaise(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value / 100)
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function formatGoal(goal: WorkoutGoal): string {
  return workoutGoalLabels[goal]
}
