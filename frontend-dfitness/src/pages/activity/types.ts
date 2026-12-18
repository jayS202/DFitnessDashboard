/** Frontend representation of the audit_logs table. */
export type ActivityEntityType = 'member' | 'plan' | 'membership' | 'payment' | 'reminder'
export type ActivityAction = 'created' | 'updated' | 'deleted'

export type GymActivity = {
  id: string
  entityType: ActivityEntityType
  entityId: string
  action: ActivityAction
  summary: string
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  createdAt: string
}

export const activityEntityLabels: Record<ActivityEntityType, string> = {
  member: 'Member',
  plan: 'Plan',
  membership: 'Membership',
  payment: 'Payment',
  reminder: 'Reminder',
}

export const activityActionLabels: Record<ActivityAction, string> = {
  created: 'Created',
  updated: 'Updated',
  deleted: 'Deleted',
}
