import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Building2,
  Clock3,
  Info,
  MapPin,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useSettings } from './settings-context'
import { formatSettingsUpdatedAt, toGymSettingsInput, type GymSettingsInput } from './types'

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

export function SettingsPage() {
  const { settings, saveSettings } = useSettings()
  const [form, setForm] = useState<GymSettingsInput>(() => toGymSettingsInput(settings))
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null)
  const savedForm = useMemo(() => toGymSettingsInput(settings), [settings])
  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(savedForm), [form, savedForm])

  function update<K extends keyof GymSettingsInput>(key: K, value: GymSettingsInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
    setFeedback(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const updated = saveSettings(form)
      setForm(toGymSettingsInput(updated))
      setFeedback({ kind: 'success', message: 'Your gym settings have been saved for this session.' })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Unable to save settings.' })
    }
  }

  function discardChanges() {
    setForm(toGymSettingsInput(settings))
    setFeedback(null)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Configuration</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Gym settings</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">Manage your gym profile and the default timing for membership expiry reminders.</p>
        </div>
        <div className="text-xs text-muted-foreground sm:text-right">
          <p className="font-medium text-foreground">Last updated</p>
          <p className="mt-1">{formatSettingsUpdatedAt(settings.updatedAt)}</p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        <div className="text-xs leading-5"><p className="font-semibold">Demo configuration</p><p className="mt-0.5 text-sky-800">Settings are currently held in application memory and reset when the page is refreshed. Database persistence will be connected with the backend.</p></div>
      </div>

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
          <button type="submit" className={primaryButton} disabled={!isDirty}><Save className="size-4" />Save settings</button>
        </div>
      </form>
    </div>
  )
}
