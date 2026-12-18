import { useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCheck,
  Clock3,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  SkipForward,
  Users,
} from 'lucide-react'
import { useMembers } from '@/pages/members/members-context'
import { formatDate } from '@/pages/members/types'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { useReminders } from './reminders-context'
import type { ReminderStatus } from './types'
import { reminderStatusLabels, reminderStatusStyles } from './types'

const primaryButton = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:brightness-[0.97] disabled:pointer-events-none disabled:opacity-50'
const secondaryButton = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'
const inputClass = 'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'

function StatusBadge({ status }: { status: ReminderStatus }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${reminderStatusStyles[status]}`}><span className="size-1.5 rounded-full bg-current" />{reminderStatusLabels[status]}</span>
}

function formatTimestamp(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(date)
}

export function RemindersPage() {
  const { reminders, rescheduleReminder, simulateSend, simulateDelivery, queueReminder, skipReminder } = useReminders()
  const { memberships } = useMemberships()
  const { members } = useMembers()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ReminderStatus>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftDate, setDraftDate] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const memberById = useMemo(() => new Map(members.map((member) => [member.id, member] as const)), [members])
  const membershipById = useMemo(() => new Map(memberships.map((membership) => [membership.id, membership] as const)), [memberships])

  const enriched = useMemo(() => reminders.map((reminder) => {
    const membership = membershipById.get(reminder.membershipId)
    const member = membership ? memberById.get(membership.memberId) : undefined
    return { reminder, membership, member }
  }), [reminders, membershipById, memberById])

  const filtered = useMemo(() => enriched.filter(({ reminder, membership, member }) => {
    const searchText = `${member?.fullName ?? ''} ${reminder.phone} ${membership?.planName ?? ''}`.toLowerCase()
    return (statusFilter === 'all' || reminder.status === statusFilter) && searchText.includes(query.trim().toLowerCase())
  }), [enriched, query, statusFilter])

  const queuedCount = reminders.filter((item) => item.status === 'queued').length
  const sentCount = reminders.filter((item) => item.status === 'sent').length
  const deliveredCount = reminders.filter((item) => item.status === 'delivered' || item.status === 'read').length
  const failedCount = reminders.filter((item) => item.status === 'failed').length

  function runAction(action: () => void, successMessage: string) {
    setError('')
    setNotice('')
    try {
      action()
      setNotice(successMessage)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The reminder action could not be completed.')
    }
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Communications</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">WhatsApp reminders</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Manage membership-expiry reminders, monitor demo delivery states, and respect each member’s WhatsApp opt-in.</p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 sm:self-auto"><MessageCircle className="size-4" /> Demo mode · No messages are sent</div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={CalendarClock} label="Queued" value={queuedCount} detail="Waiting for owner action" />
        <Metric icon={Send} label="Sent" value={sentCount} detail="Simulated provider acceptance" />
        <Metric icon={CheckCheck} label="Delivered / read" value={deliveredCount} detail="Simulated delivery receipts" />
        <Metric icon={AlertTriangle} label="Failed" value={failedCount} detail="Needs review or retry" />
      </div>

      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900">
        <div className="flex items-start gap-3"><MessageCircle className="mt-0.5 size-4 shrink-0" /><div><p className="font-semibold">WhatsApp provider is not connected</p><p className="mt-1 leading-6 text-sky-800">The buttons below only simulate provider responses in browser memory. Real delivery requires a server-side WhatsApp provider integration, approved template, scheduling job, and verified member opt-in. The default demo schedule is two days before membership expiry.</p></div></div>
      </div>

      {error ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold text-foreground">Expiry reminder queue</h2><p className="mt-0.5 text-xs text-muted-foreground">One reminder record per membership</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input className={`${inputClass} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search member, phone or plan" /></div>
            <select className={inputClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | ReminderStatus)} aria-label="Filter reminders by status"><option value="all">All statuses</option>{Object.entries(reminderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><CalendarClock className="size-5" /></div><h3 className="mt-3 font-semibold text-foreground">No reminders found</h3><p className="mt-1 text-sm text-muted-foreground">Paid memberships with an upcoming or current expiry appear here when a reminder record is created.</p></div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map(({ reminder, membership, member }) => (
              <div key={reminder.id} className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(130px,0.7fr)_minmax(140px,0.7fr)_minmax(250px,1fr)] xl:items-center">
                <div className="min-w-0"><div className="flex items-center gap-2"><div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{member?.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() ?? 'NA'}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-foreground">{member?.fullName ?? 'Unknown member'}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{reminder.phone || 'No phone'} · {membership?.planName ?? 'Membership unavailable'}</p></div></div>
                  {reminder.failureReason ? <p className="mt-2 text-xs text-rose-600">Failure: {reminder.failureReason}</p> : null}
                  {reminder.skipReason ? <p className="mt-2 text-xs text-muted-foreground">Skipped: {reminder.skipReason}</p> : null}
                </div>
                <div><p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Reminder date</p>{editingId === reminder.id ? <div className="mt-1 flex flex-wrap gap-1.5"><input aria-label="Reminder date" type="date" className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs" value={draftDate} onChange={(event) => setDraftDate(event.target.value)} /><button className={primaryButton} onClick={() => runAction(() => { rescheduleReminder(reminder.id, draftDate); setEditingId(null) }, 'Reminder date updated.')}>Save</button></div> : <p className="mt-1 text-sm font-medium text-foreground">{formatDate(reminder.reminderDate)}</p>}</div>
                <div><p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Status / attempts</p><div className="mt-1 flex flex-wrap items-center gap-2"><StatusBadge status={reminder.status} /><span className="text-xs text-muted-foreground">{reminder.attempts} attempts</span></div><p className="mt-1 text-[11px] text-muted-foreground">Last attempt: {formatTimestamp(reminder.lastAttemptAt)}</p></div>
                <div className="flex flex-wrap gap-2 xl:justify-end">
                  {reminder.status === 'queued' ? <><button className={primaryButton} onClick={() => runAction(() => simulateSend(reminder.id), 'Demo send accepted. No WhatsApp message was actually sent.')}><Send className="size-3.5" />Simulate send</button><button className={secondaryButton} onClick={() => runAction(() => skipReminder(reminder.id, 'Skipped by gym owner.'), 'Reminder skipped.')}><SkipForward className="size-3.5" />Skip</button><button className={secondaryButton} onClick={() => { setEditingId(reminder.id); setDraftDate(reminder.reminderDate) }}>Reschedule</button></> : null}
                  {reminder.status === 'sent' ? <><button className={primaryButton} onClick={() => runAction(() => simulateDelivery(reminder.id, 'delivered'), 'Demo delivery receipt recorded.')}><CheckCheck className="size-3.5" />Mark delivered</button><button className={secondaryButton} onClick={() => runAction(() => simulateDelivery(reminder.id, 'failed'), 'Demo delivery failure recorded.')}><AlertTriangle className="size-3.5" />Simulate failure</button></> : null}
                  {reminder.status === 'failed' || reminder.status === 'skipped' ? <button className={secondaryButton} onClick={() => runAction(() => queueReminder(reminder.id), 'Reminder returned to the queue.')}><RefreshCw className="size-3.5" />Queue again</button> : null}
                  {reminder.status === 'delivered' ? <button className={secondaryButton} onClick={() => runAction(() => simulateDelivery(reminder.id, 'read'), 'Demo read receipt recorded.')}>Mark read</button> : null}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-2 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span className="inline-flex items-center gap-1.5"><Users className="size-3.5" /> {filtered.length} of {reminders.length} reminder records</span><span>One expiry reminder per membership · Times use Asia/Kolkata</span></div>
      </section>

      <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Clock3 className="mt-0.5 size-3.5 shrink-0" /><p>Reminder records are held in frontend memory and reset on refresh. Delivery states are demonstrations only; they are not provider-confirmed WhatsApp events.</p></div>
    </div>
  )
}

function Metric({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value: number; detail: string }) {
  return <div className="rounded-xl border border-border bg-card p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-medium text-muted-foreground">{label}</span><Icon className="size-4 text-muted-foreground" /></div><p className="mt-3 text-2xl font-semibold tabular-nums text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>
}
