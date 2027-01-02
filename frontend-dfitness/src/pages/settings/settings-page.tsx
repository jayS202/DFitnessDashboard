import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Building2,
  Clock3,
  Info,
  IndianRupee,
  MapPin,
  RotateCcw,
  Save,
  ShieldCheck,
  Cloud,
  RefreshCw,
  Link2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSettings } from './settings-context'
import { formatSettingsUpdatedAt, toGymSettingsInput, type GymSettingsInput } from './types'
import { beginGoogleDriveConnection, fetchGoogleDriveStatus, type GoogleDriveStatus } from './google-drive-api'

const inputClass = 'mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const textareaClass = 'mt-1.5 min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const primaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-[0.97] disabled:pointer-events-none disabled:opacity-50'
const secondaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

function SectionCard({ title, description, icon: Icon, children }: {
  title: string
  description: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-start gap-3 border-b border-border px-4 py-4 sm:px-5">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Icon className="size-4" /></span>
        <div className="min-w-0"><h2 className="text-sm font-semibold text-foreground">{title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function Field({ label, htmlFor, children, hint }: {
  label: string
  htmlFor: string
  children: ReactNode
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">{label}</label>
      {children}
      {hint ? <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function GoogleDriveConnectionCard() {
  const [driveStatus, setDriveStatus] = useState<GoogleDriveStatus | null>(null)
  const [isLoadingDrive, setIsLoadingDrive] = useState(true)
  const [isConnectingDrive, setIsConnectingDrive] = useState(false)
  const [driveError, setDriveError] = useState('')
  const [driveSuccess, setDriveSuccess] = useState('')
  const popupRef = useRef<Window | null>(null)
  const popupPollRef = useRef<number | null>(null)

  async function refreshDriveStatus() {
    try {
      const value = await fetchGoogleDriveStatus()
      setDriveStatus(value)
      setDriveError('')
    } catch (error) {
      setDriveError(error instanceof Error ? error.message : 'Unable to check Google Drive connection.')
    } finally {
      setIsLoadingDrive(false)
    }
  }

  useEffect(() => {
    void refreshDriveStatus()
  }, [])

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
      let apiOrigin = ''
      try { apiOrigin = new URL(apiBase).origin } catch { return }
      if (event.origin !== apiOrigin || event.source !== popupRef.current) return
      const data = event.data as { type?: string; status?: string; message?: string } | null
      if (data?.type !== 'dfitness-google-drive-oauth') return
      popupRef.current = null
      if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current)
      popupPollRef.current = null
      setIsConnectingDrive(false)
      if (data.status === 'success') {
        setDriveSuccess(data.message || 'Google Drive connected successfully.')
        setDriveError('')
        void refreshDriveStatus()
      } else {
        setDriveError(data.message || 'Google Drive connection was not completed.')
      }
    }
    window.addEventListener('message', listener)
    return () => {
      window.removeEventListener('message', listener)
      if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current)
    }
  }, [])

  async function connectDrive() {
    setIsConnectingDrive(true)
    setDriveError('')
    setDriveSuccess('')
    // Open synchronously from the click event so browser popup blockers allow it.
    const popup = window.open('about:blank', 'dfitness-google-drive-oauth', 'popup=yes,width=620,height=760')
    if (!popup) {
      setIsConnectingDrive(false)
      setDriveError('Your browser blocked the Google sign-in popup. Allow pop-ups for this DFitness address and try again.')
      return
    }
    popupRef.current = popup
    try {
      const response = await beginGoogleDriveConnection()
      popup.location.href = response.authorization_url
      // Poll as a fallback for browsers that suppress window.opener across Google domains.
      popupPollRef.current = window.setInterval(() => {
        if (!popup.closed) return
        if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current)
        popupPollRef.current = null
        popupRef.current = null
        setIsConnectingDrive(false)
        void fetchGoogleDriveStatus().then((value) => {
          setDriveStatus(value)
          if (value.connected) {
            setDriveSuccess(`Connected to ${value.account_email || 'Google Drive'}.`)
            setDriveError('')
          } else {
            setDriveError('Google Drive authorization was not completed. You can try again.')
          }
        }).catch((cause) => {
          setDriveError(cause instanceof Error ? cause.message : 'Unable to verify Google Drive connection.')
        })
      }, 700)
    } catch (error) {
      popup.close()
      popupRef.current = null
      if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current)
      popupPollRef.current = null
      setIsConnectingDrive(false)
      setDriveError(error instanceof Error ? error.message : 'Unable to start Google Drive connection.')
    }
  }

  return (
    <SectionCard title="Google Drive storage" description="Connect the same Google account used by the DFitness gym owner. Member profile photos will be stored in a private DFitness folder." icon={Cloud}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {isLoadingDrive ? (
            <p className="text-sm text-muted-foreground">Checking Google Drive connection…</p>
          ) : driveStatus?.connected ? (
            <>
              <p className="text-sm font-semibold text-emerald-700">Connected to Google Drive</p>
              <p className="mt-1 text-sm text-foreground">{driveStatus.account_email}</p>
              <p className="mt-1 text-xs text-muted-foreground">Private folder: {driveStatus.folder_name || 'DFitness Member Photos'}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-foreground">Google Drive is not connected</p>
              <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">Connect your gym-owner Google account. DFitness requests access only to files created by this application, not your entire Drive.</p>
            </>
          )}
        </div>
        <button type="button" className={driveStatus?.connected ? secondaryButton : primaryButton} onClick={() => void connectDrive()} disabled={isLoadingDrive || isConnectingDrive}>
          {isConnectingDrive ? <RefreshCw className="size-4 animate-spin" /> : <Link2 className="size-4" />}
          {isConnectingDrive ? 'Connecting…' : driveStatus?.connected ? 'Reconnect Google Drive' : 'Connect Google Drive'}
        </button>
      </div>
      {driveError ? <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{driveError}</p> : null}
      {driveSuccess ? <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{driveSuccess}</p> : null}
      <p className="mt-3 text-xs leading-5 text-muted-foreground">The Google Drive refresh token is encrypted in PostgreSQL. Photo files are private and are served through the authenticated DFitness API; no public sharing links are created.</p>
    </SectionCard>
  )
}

export function SettingsPage() {
  const { settings, saveSettings, isLoading, isSaving, loadError } = useSettings()
  const [form, setForm] = useState<GymSettingsInput>(() => toGymSettingsInput(settings))
  const [admissionFeeInput, setAdmissionFeeInput] = useState(() => (settings.admissionFeePaise / 100).toFixed(2))
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null)
  const hasUserEdited = useRef(false)
  const savedForm = useMemo(() => toGymSettingsInput(settings), [settings])
  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(savedForm), [form, savedForm])

  useEffect(() => {
    if (!hasUserEdited.current) {
      setForm(savedForm)
      setAdmissionFeeInput((savedForm.admissionFeePaise / 100).toFixed(2))
    }
  }, [savedForm])

  function update<K extends keyof GymSettingsInput>(key: K, value: GymSettingsInput[K]) {
    hasUserEdited.current = true
    setForm((current) => ({ ...current, [key]: value }))
    setFeedback(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const updated = await saveSettings(form)
      hasUserEdited.current = false
      setForm(toGymSettingsInput(updated))
      setAdmissionFeeInput((updated.admissionFeePaise / 100).toFixed(2))
      setFeedback({ kind: 'success', message: 'Your gym settings have been saved to the database.' })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to save settings.' })
    }
  }

  function discardChanges() {
    hasUserEdited.current = false
    setForm(toGymSettingsInput(settings))
    setAdmissionFeeInput((settings.admissionFeePaise / 100).toFixed(2))
    setFeedback(null)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Configuration</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Gym settings</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">Manage your gym profile, admission fee and membership expiry reminders.</p>
        </div>
        <div className="text-xs text-muted-foreground sm:text-right">
          <p className="font-medium text-foreground">Last updated</p>
          <p className="mt-1">{formatSettingsUpdatedAt(settings.updatedAt)}</p>
        </div>
      </div>

      {loadError ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-rose-900">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div className="text-xs leading-5"><p className="font-semibold">Unable to load saved settings</p><p className="mt-0.5 text-rose-800">{loadError}</p><p className="mt-1 text-rose-800">Check that the backend is running, then refresh this page before editing.</p></div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sky-900">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div className="text-xs leading-5"><p className="font-semibold">Database-backed configuration</p><p className="mt-0.5 text-sky-800">Gym profile and reminder timing are stored in PostgreSQL. Timezone and currency remain fixed to Asia/Kolkata and INR.</p></div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <SectionCard title="Gym profile" description="Basic details used to identify your gym in the dashboard and future member communications." icon={Building2}>
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Gym name" htmlFor="gym-name" hint="Required. This is the name associated with your single-gym workspace.">
              <input id="gym-name" className={inputClass} value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Enter your gym name" required maxLength={120} />
            </Field>
            <Field label="Contact phone" htmlFor="gym-phone" hint="Optional. Include the country code when applicable.">
              <input id="gym-phone" className={inputClass} type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="e.g. +91 98765 43210" />
            </Field>
            <Field label="Contact email" htmlFor="gym-email" hint="Optional. Used for gym contact details, not for login.">
              <input id="gym-email" className={inputClass} type="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="gym@example.com" />
            </Field>
            <Field label="Gym address" htmlFor="gym-address" hint="Optional. Add the full address for reference.">
              <textarea id="gym-address" className={textareaClass} rows={3} value={form.address} onChange={(event) => update('address', event.target.value)} placeholder="Street, area, city, state, PIN code" />
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Admission fee" description="Set the default amount that can optionally be added when recording a member's payment." icon={IndianRupee}>
          <div className="max-w-md">
            <Field label="Default admission fee" htmlFor="admission-fee" hint="Enter 0 when the gym does not charge an admission fee. The fee is applied only when the owner selects it while recording a payment.">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <input
                  id="admission-fee"
                  className={`${inputClass} pl-8`}
                  type="number"
                  min={0}
                  max="90071992547409.91"
                  step="0.01"
                  value={admissionFeeInput}
                  onChange={(event) => {
                    const value = event.target.value
                    setAdmissionFeeInput(value)
                    hasUserEdited.current = true
                    setFeedback(null)
                    if (value === '') {
                      update('admissionFeePaise', 0)
                    } else if (/^\d*(?:\.\d{0,2})?$/.test(value) && Number.isFinite(Number(value))) {
                      update('admissionFeePaise', Math.round(Number(value) * 100))
                    }
                  }}
                  onBlur={() => setAdmissionFeeInput((form.admissionFeePaise / 100).toFixed(2))}
                  required
                />
              </div>
            </Field>
            <p className="mt-2 text-xs text-muted-foreground">Current default: {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(form.admissionFeePaise / 100)}. Changing this setting will not modify previously recorded payments.</p>
          </div>
        </SectionCard>

        <SectionCard title="Membership reminders" description="Choose how many days before a paid membership expires the default WhatsApp reminder should be scheduled." icon={Clock3}>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)] md:items-start">
            <Field label="Remind members before expiry" htmlFor="reminder-days" hint="Allowed range: 0–30 days. Zero means the reminder date is the membership expiry date.">
              <div className="relative max-w-xs">
                <input id="reminder-days" className={`${inputClass} pr-20`} type="number" min={0} max={30} step={1} value={form.reminderDaysBefore} onChange={(event) => update('reminderDaysBefore', Number(event.target.value))} required />
                <span className="pointer-events-none absolute right-3 top-[calc(50%+3px)] -translate-y-1/2 text-sm text-muted-foreground">days before</span>
              </div>
            </Field>
            <div className="rounded-lg border border-border bg-muted/40 p-3.5">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground"><ShieldCheck className="size-4 text-lime-700" /> Eligibility rules</div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">A reminder can be queued only for a paid membership and a non-archived member who has opted in to WhatsApp messages. A membership can have only one expiry reminder.</p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">This timing is applied when new reminder records are created. Existing reminders keep their current scheduled date, including any owner rescheduling.</p>
            </div>
          </div>
        </SectionCard>

        <GoogleDriveConnectionCard />

        <SectionCard title="Regional defaults" description="These defaults match the date and currency formatting currently used throughout this India-focused release." icon={MapPin}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium text-muted-foreground">Timezone</p>
              <p className="mt-2 text-sm font-semibold text-foreground">Asia/Kolkata</p>
              <p className="mt-1 text-xs text-muted-foreground">Calendar dates and displayed timestamps.</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-xs font-medium text-muted-foreground">Currency</p>
              <p className="mt-2 text-sm font-semibold text-foreground">INR — Indian Rupee</p>
              <p className="mt-1 text-xs text-muted-foreground">Payment and report values are represented internally in paise.</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Timezone and currency are read-only here because the current members, payments, reports, and reminders modules are configured to use Asia/Kolkata and INR.</p>
        </SectionCard>

        {feedback ? (
          <div role="status" aria-live="polite" className={`rounded-lg border p-3 text-sm ${feedback.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            {feedback.message}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={secondaryButton} onClick={discardChanges} disabled={!isDirty}><RotateCcw className="size-4" />Discard changes</button>
          <button type="submit" className={primaryButton} disabled={!isDirty || isLoading || isSaving || Boolean(loadError)}><Save className="size-4" />{isSaving ? 'Saving…' : isLoading ? 'Loading…' : 'Save settings'}</button>
        </div>
      </form>
    </div>
  )
}
