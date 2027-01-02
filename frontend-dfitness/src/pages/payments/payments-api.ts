import { apiRequest } from '@/lib/api'
import type { PaymentMethod, PaymentState } from '@/pages/members/types'
import type { CreatePaymentInput, GymPayment } from './types'

type ApiPayment = {
  id: string
  membership_id: string
  amount_paise: number | string
  admission_fee_paise?: number | string
  currency: string
  method: PaymentMethod
  status: PaymentState
  provider: string | null
  provider_link_id: string | null
  provider_payment_id: string | null
  payment_link_url: string | null
  link_expires_at: string | null
  paid_at: string | null
  failure_reason: string | null
  reference: string | null
  notes: string | null
  recorded_by: string | null
  created_at: string
  updated_at: string
}

type ApiPaymentList = {
  items: ApiPayment[]
  total: number
  page: number
  page_size: number
  pages: number
}

export function fromApiPayment(item: ApiPayment): GymPayment {
  return {
    id: item.id,
    membershipId: item.membership_id,
    amountPaise: Number(item.amount_paise),
    admissionFeePaise: Number(item.admission_fee_paise ?? 0),
    currency: 'INR',
    method: item.method,
    status: item.status,
    provider: item.provider,
    providerLinkId: item.provider_link_id,
    providerPaymentId: item.provider_payment_id,
    paymentLinkUrl: item.payment_link_url,
    linkExpiresAt: item.link_expires_at,
    paidAt: item.paid_at,
    failureReason: item.failure_reason,
    reference: item.reference,
    notes: item.notes ?? '',
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  }
}

export async function fetchAllPayments(): Promise<GymPayment[]> {
  const pageSize = 100
  const firstPage = await apiRequest<ApiPaymentList>(`/payments?page=1&page_size=${pageSize}`)
  const rows = [...firstPage.items]

  for (let page = 2; page <= firstPage.pages; page += 1) {
    const nextPage = await apiRequest<ApiPaymentList>(`/payments?page=${page}&page_size=${pageSize}`)
    rows.push(...nextPage.items)
  }

  return rows.map(fromApiPayment)
}

export async function postPayment(input: CreatePaymentInput): Promise<GymPayment> {
  const result = await apiRequest<ApiPayment>('/payments', {
    method: 'POST',
    body: JSON.stringify({
      membership_id: input.membershipId,
      method: input.method,
      charge_admission_fee: input.chargeAdmissionFee,
      reference: input.reference.trim() || null,
      notes: input.notes.trim() || null,
    }),
  })
  return fromApiPayment(result)
}

export async function postCancelPendingPayment(id: string, reason = ''): Promise<GymPayment> {
  const result = await apiRequest<ApiPayment>(`/payments/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason.trim() || null }),
  })
  return fromApiPayment(result)
}
