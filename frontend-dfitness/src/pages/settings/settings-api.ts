import { apiRequest } from '@/lib/api'
import type { GymSettings, GymSettingsInput } from './types'

type ApiGymSettings = {
  id: number
  name: string
  address: string | null
  phone: string | null
  email: string | null
  timezone: string
  currency: string
  reminder_days_before: number
  admission_fee_paise: number | string
  updated_at: string
}

function fromApi(value: ApiGymSettings): GymSettings {
  return {
    id: 1,
    name: value.name,
    address: value.address ?? '',
    phone: value.phone ?? '',
    email: value.email ?? '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    reminderDaysBefore: value.reminder_days_before,
    admissionFeePaise: Number(value.admission_fee_paise ?? 0),
    updatedAt: value.updated_at,
  }
}

function toApi(input: GymSettingsInput) {
  return {
    name: input.name,
    address: input.address,
    phone: input.phone,
    email: input.email,
    reminder_days_before: input.reminderDaysBefore,
    admission_fee_paise: input.admissionFeePaise,
  }
}

export async function fetchGymSettings(): Promise<GymSettings> {
  const response = await apiRequest<ApiGymSettings>('/settings')
  return fromApi(response)
}

export async function persistGymSettings(input: GymSettingsInput): Promise<GymSettings> {
  const response = await apiRequest<ApiGymSettings>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(toApi(input)),
  })
  return fromApi(response)
}
