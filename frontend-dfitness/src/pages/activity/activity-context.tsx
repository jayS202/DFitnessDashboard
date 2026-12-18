import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useMembers } from '@/pages/members/members-context'
import { usePlans } from '@/pages/plans/plans-context'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { usePayments } from '@/pages/payments/payments-context'
import { useReminders } from '@/pages/reminders/reminders-context'
import type { ActivityAction, ActivityEntityType, GymActivity } from './types'

const MAX_ACTIVITY_ITEMS = 300

type Snapshot = {
  key: string
  entityType: ActivityEntityType
  entityId: string
  title: string
  values: Record<string, unknown>
  createdAt: string | null
}

type ActivityContextValue = {
  activity: GymActivity[]
}

const ActivityContext = createContext<ActivityContextValue | null>(null)

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function textValue(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

/** Only business fields are projected. Contact details, health notes, and addresses are excluded. */
function projectRecord(entityType: ActivityEntityType, raw: Record<string, unknown>): Record<string, unknown> {
  if (entityType === 'member') {
    const membership = asRecord(raw.membership)
    return {
      fullName: textValue(raw.fullName, 'Member'),
      archived: Boolean(raw.archivedAt),
      membershipStatus: membership?.status ?? null,
      paymentCount: Array.isArray(raw.payments) ? raw.payments.length : 0,
    }
  }

  if (entityType === 'plan') {
    return {
      name: textValue(raw.name, 'Plan'),
      durationValue: raw.durationValue,
      durationUnit: raw.durationUnit,
      pricePaise: raw.pricePaise,
      isActive: raw.isActive,
    }
  }

  if (entityType === 'membership') {
    return {
      planName: textValue(raw.planName, 'Membership'),
      startDate: raw.startDate,
      endDate: raw.endDate,
      status: raw.status,
      pricePaise: raw.pricePaise,
    }
  }

  if (entityType === 'payment') {
    return {
      method: raw.method,
      status: raw.status,
      amountPaise: raw.amountPaise,
      paidAt: raw.paidAt,
    }
  }

  return {
    reminderDate: raw.reminderDate,
    status: raw.status,
    attempts: raw.attempts,
    sentAt: raw.sentAt,
    deliveredAt: raw.deliveredAt,
  }
}

function getTitle(entityType: ActivityEntityType, values: Record<string, unknown>): string {
  if (entityType === 'member') return textValue(values.fullName, 'Member')
  if (entityType === 'plan') return textValue(values.name, 'Plan')
  if (entityType === 'membership') return textValue(values.planName, 'Membership')
  if (entityType === 'payment') {
    const method = textValue(values.method, 'Payment')
    return `${method.replace(/_/g, ' ')} payment`
  }
  return 'WhatsApp expiry reminder'
}

function buildSnapshots(
  members: unknown[],
  plans: unknown[],
  memberships: unknown[],
  payments: unknown[],
  reminders: unknown[],
): Snapshot[] {
  const sources: Array<{ type: ActivityEntityType; records: unknown[] }> = [
    { type: 'member', records: members },
    { type: 'plan', records: plans },
    { type: 'membership', records: memberships },
    { type: 'payment', records: payments },
    { type: 'reminder', records: reminders },
  ]

  return sources.flatMap(({ type, records }) => records.flatMap((value) => {
    const raw = asRecord(value)
    if (!raw || raw.id === undefined || raw.id === null) return []
    const entityId = String(raw.id)
    const values = projectRecord(type, raw)
    const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : null
    return [{
      key: `${type}:${entityId}`,
      entityType: type,
      entityId,
      title: getTitle(type, values),
      values,
      createdAt,
    }]
  }))
}

function toSnapshotMap(snapshots: Snapshot[]): Map<string, Snapshot> {
  return new Map(snapshots.map((snapshot) => [snapshot.key, snapshot]))
}

function makeActivity(
  snapshot: Snapshot,
  action: ActivityAction,
  oldValues: Record<string, unknown> | null,
  newValues: Record<string, unknown> | null,
  createdAt = new Date().toISOString(),
): GymActivity {
  const verb = action === 'created' ? 'Created' : action === 'updated' ? 'Updated' : 'Deleted'
  return {
    id: `activity-${crypto.randomUUID()}`,
    entityType: snapshot.entityType,
    entityId: snapshot.entityId,
    action,
    summary: `${verb} ${snapshot.entityType}: ${snapshot.title}`,
    oldValues,
    newValues,
    createdAt,
  }
}

function createInitialActivity(snapshots: Snapshot[]): GymActivity[] {
  return snapshots
    .filter((snapshot) => snapshot.createdAt && !Number.isNaN(new Date(snapshot.createdAt).getTime()))
    .map((snapshot) => makeActivity(snapshot, 'created', null, snapshot.values, snapshot.createdAt ?? undefined))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60)
}

function diffValues(
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
): { oldValues: Record<string, unknown>; newValues: Record<string, unknown> } | null {
  const oldValues: Record<string, unknown> = {}
  const newValues: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)])

  for (const key of keys) {
    const before = previous[key]
    const after = next[key]
    if (JSON.stringify(before) === JSON.stringify(after)) continue
    oldValues[key] = before ?? null
    newValues[key] = after ?? null
  }

  return Object.keys(newValues).length ? { oldValues, newValues } : null
}

export function ActivityProvider({ children }: { children: ReactNode }) {
  const { members } = useMembers()
  const { plans } = usePlans()
  const { memberships } = useMemberships()
  const { payments } = usePayments()
  const { reminders } = useReminders()

  const snapshots = useMemo(() => buildSnapshots(
    members as unknown[],
    plans as unknown[],
    memberships as unknown[],
    payments as unknown[],
    reminders as unknown[],
  ), [members, plans, memberships, payments, reminders])

  const previousSnapshots = useRef<Map<string, Snapshot> | null>(null)
  const [activity, setActivity] = useState<GymActivity[]>(() => createInitialActivity(snapshots))

  useEffect(() => {
    const current = toSnapshotMap(snapshots)
    if (previousSnapshots.current === null) {
      previousSnapshots.current = current
      return
    }

    const previous = previousSnapshots.current
    const changes: GymActivity[] = []

    for (const [key, next] of current) {
      const before = previous.get(key)
      if (!before) {
        changes.push(makeActivity(next, 'created', null, next.values))
        continue
      }
      const diff = diffValues(before.values, next.values)
      if (diff) changes.push(makeActivity(next, 'updated', diff.oldValues, diff.newValues))
    }

    for (const [key, before] of previous) {
      if (!current.has(key)) {
        changes.push(makeActivity(before, 'deleted', before.values, null))
      }
    }

    previousSnapshots.current = current
    if (changes.length) {
      setActivity((existing) => [...changes.reverse(), ...existing].slice(0, MAX_ACTIVITY_ITEMS))
    }
  }, [snapshots])

  const value = useMemo(() => ({ activity }), [activity])
  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
}

export function useActivity() {
  const context = useContext(ActivityContext)
  if (!context) throw new Error('useActivity must be used within ActivityProvider')
  return context
}
