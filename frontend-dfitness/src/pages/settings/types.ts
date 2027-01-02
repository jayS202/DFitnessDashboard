/** Mirrors the single-row gym_settings table used by this single-gym dashboard. */
export type GymSettings = {
  id: 1
  name: string
  address: string
  phone: string
  email: string
  timezone: 'Asia/Kolkata'
  currency: 'INR'
  reminderDaysBefore: number
  admissionFeePaise: number
  updatedAt: string
}

export type GymSettingsInput = Pick<
  GymSettings,
  'name' | 'address' | 'phone' | 'email' | 'reminderDaysBefore' | 'admissionFeePaise'
>

export const initialGymSettings: GymSettings = {
  id: 1,
  name: 'Your Gym',
  address: '',
  phone: '',
  email: '',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  reminderDaysBefore: 2,
  admissionFeePaise: 0,
  updatedAt: new Date().toISOString(),
}

export function toGymSettingsInput(settings: GymSettings): GymSettingsInput {
  return {
    name: settings.name,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    reminderDaysBefore: settings.reminderDaysBefore,
    admissionFeePaise: settings.admissionFeePaise,
  }
}

export function formatSettingsUpdatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not saved yet'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}
