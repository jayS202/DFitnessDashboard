import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { fetchGymSettings, persistGymSettings } from './settings-api'
import { initialGymSettings, type GymSettings, type GymSettingsInput } from './types'

type SettingsContextValue = {
  settings: GymSettings
  isLoading: boolean
  isSaving: boolean
  loadError: string | null
  saveSettings: (input: GymSettingsInput) => Promise<GymSettings>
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
  if (!Number.isSafeInteger(input.admissionFeePaise) || input.admissionFeePaise < 0) {
    throw new Error('Admission fee must be a valid non-negative amount.')
  }

  return {
    name,
    address: input.address.trim(),
    phone: input.phone.trim(),
    email,
    reminderDaysBefore: input.reminderDaysBefore,
    admissionFeePaise: input.admissionFeePaise,
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GymSettings>(initialGymSettings)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetchGymSettings()
      .then((loaded) => {
        if (active) {
          setSettings(loaded)
          setLoadError(null)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load gym settings.')
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [])

  const saveSettings = useCallback(async (input: GymSettingsInput) => {
    const validated = validateSettings(input)
    setIsSaving(true)
    try {
      const updated = await persistGymSettings(validated)
      setSettings(updated)
      setLoadError(null)
      return updated
    } finally {
      setIsSaving(false)
    }
  }, [])

  const value = useMemo(
    () => ({ settings, isLoading, isSaving, loadError, saveSettings }),
    [settings, isLoading, isSaving, loadError, saveSettings],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used within SettingsProvider')
  return context
}
