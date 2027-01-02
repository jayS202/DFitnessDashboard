import { apiRequest } from '@/lib/api'
import type { PaymentMethod, PaymentState } from '@/pages/members/types'

export type ReportRange = '7d' | '30d' | '90d' | '12m'

export type ReportPayment = {
  id: string
  membershipId: string
  memberId: string
  memberName: string
  createdAt: string
  paidAt: string | null
  method: PaymentMethod
  status: PaymentState
  amountPaise: number
  admissionFeePaise: number
  reference: string | null
}

export type ReportBucket = {
  label: string
  startDate: string
  revenue: number
  members: number
}

export type ReportsData = {
  range: ReportRange
  today: string
  startDate: string
  endDate: string
  revenuePaise: number
  successfulPaymentCount: number
  newMembers: number
  paymentRecordsCount: number
  successRate: number
  averagePaymentPaise: number
  allTimeRevenuePaise: number
  membershipSnapshot: {
    active: number
    pendingPayment: number
    upcoming: number
    expired: number
    cancelled: number
    total: number
    expiringIn7Days: number
  }
  buckets: ReportBucket[]
  methodTotals: Array<{ method: PaymentMethod; amount: number }>
  topPlans: Array<{ name: string; count: number; revenue: number }>
  recentPayments: ReportPayment[]
  periodPayments: ReportPayment[]
  expiringMemberships: Array<{
    id: string
    memberId: string
    memberName: string
    planName: string
    endDate: string
    daysRemaining: number
  }>
}

type ApiReport = {
  range: ReportRange
  today: string
  start_date: string
  end_date: string
  revenue_paise: number | string
  successful_payment_count: number
  new_members: number
  payment_records_count: number
  success_rate: number
  average_payment_paise: number | string
  all_time_revenue_paise: number | string
  membership_snapshot: {
    active: number
    pending_payment: number
    upcoming: number
    expired: number
    cancelled: number
    total: number
    expiring_in_7_days: number
  }
  buckets: Array<{
    label: string
    start_date: string
    revenue_paise: number | string
    members: number
  }>
  method_totals: Array<{ method: PaymentMethod; amount_paise: number | string }>
  top_plans: Array<{ name: string; count: number; revenue_paise: number | string }>
  recent_payments: ApiReportPayment[]
  period_payments: ApiReportPayment[]
  expiring_memberships: Array<{
    id: string
    member_id: string
    member_name: string
    plan_name: string
    end_date: string
    days_remaining: number
  }>
}

type ApiReportPayment = {
  id: string
  membership_id: string
  member_id: string
  member_name: string
  created_at: string
  paid_at: string | null
  method: PaymentMethod
  status: PaymentState
  amount_paise: number | string
  admission_fee_paise?: number | string
  reference: string | null
}

function fromPayment(item: ApiReportPayment): ReportPayment {
  return {
    id: item.id,
    membershipId: item.membership_id,
    memberId: item.member_id,
    memberName: item.member_name,
    createdAt: item.created_at,
    paidAt: item.paid_at,
    method: item.method,
    status: item.status,
    amountPaise: Number(item.amount_paise),
    admissionFeePaise: Number(item.admission_fee_paise ?? 0),
    reference: item.reference,
  }
}

export async function fetchReports(range: ReportRange): Promise<ReportsData> {
  const response = await apiRequest<ApiReport>(`/reports/summary?range=${encodeURIComponent(range)}`)
  return {
    range: response.range,
    today: response.today,
    startDate: response.start_date,
    endDate: response.end_date,
    revenuePaise: Number(response.revenue_paise),
    successfulPaymentCount: response.successful_payment_count,
    newMembers: response.new_members,
    paymentRecordsCount: response.payment_records_count,
    successRate: response.success_rate,
    averagePaymentPaise: Number(response.average_payment_paise),
    allTimeRevenuePaise: Number(response.all_time_revenue_paise),
    membershipSnapshot: {
      active: response.membership_snapshot.active,
      pendingPayment: response.membership_snapshot.pending_payment,
      upcoming: response.membership_snapshot.upcoming,
      expired: response.membership_snapshot.expired,
      cancelled: response.membership_snapshot.cancelled,
      total: response.membership_snapshot.total,
      expiringIn7Days: response.membership_snapshot.expiring_in_7_days,
    },
    buckets: response.buckets.map((bucket) => ({
      label: bucket.label,
      startDate: bucket.start_date,
      revenue: Number(bucket.revenue_paise) / 100,
      members: bucket.members,
    })),
    methodTotals: response.method_totals.map((item) => ({
      method: item.method,
      amount: Number(item.amount_paise),
    })),
    topPlans: response.top_plans.map((item) => ({
      name: item.name,
      count: item.count,
      revenue: Number(item.revenue_paise),
    })),
    recentPayments: response.recent_payments.map(fromPayment),
    periodPayments: response.period_payments.map(fromPayment),
    expiringMemberships: response.expiring_memberships.map((item) => ({
      id: item.id,
      memberId: item.member_id,
      memberName: item.member_name,
      planName: item.plan_name,
      endDate: item.end_date,
      daysRemaining: item.days_remaining,
    })),
  }
}
