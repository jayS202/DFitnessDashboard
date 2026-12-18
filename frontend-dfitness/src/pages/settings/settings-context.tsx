import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { initialGymSettings, type GymSettings, type GymSettingsInput } from './types'

type SettingsContextValue = {
  settings: GymSettings
  saveSettings: (input: GymSettingsInput) => GymSettings
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function validateSettings(input: GymSettingsInput): GymSettingsInput {
  const name = input.name.trim()
  const email = input.email.trim()

  if (!name) throw new Error('Enter your gym name before saving.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address or leave the field empty.')
  }
  if (!Number.isInteger(input.reminderDaysBefore) || input.reminderDaysBefore < 0 || input.reminderDaysBefore > 30) {
    throw new Error('Reminder timing must be a whole number between 0 and 30 days.')
  }

  return {
    name,
    address: input.address.trim(),
    phone: input.phone.trim(),
    email,
    reminderDaysBefore: input.reminderDaysBefore,
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GymSettings>(initialGymSettings)

  const saveSettings = useCallback((input: GymSettingsInput) => {
    const validated = validateSettings(input)
    const next: GymSettings = {
      ...settings,
      ...validated,
      // The first release is configured for Indian gyms; other modules currently
      // format all dates and currency using these same regional defaults.
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      updatedAt: new Date().toISOString(),
    }
    setSettings(next)
    return next
  }, [settings])

  const value = useMemo(() => ({ settings, saveSettings }), [settings, saveSettings])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used within SettingsProvider')
  return context
}
