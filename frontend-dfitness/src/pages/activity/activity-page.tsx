import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownToLine,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  Search,
} from 'lucide-react'
import { useActivity } from './activity-context'
import {
  activityActionLabels,
  activityEntityLabels,
  type ActivityAction,
  type ActivityEntityType,
  type GymActivity,
} from './types'

const inputClass = 'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const buttonClass = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

const entityOptions: Array<{ value: 'all' | ActivityEntityType; label: string }> = [
  { value: 'all', label: 'All entities' },
  { value: 'member', label: 'Members' },
  { value: 'plan', label: 'Plans' },
  { value: 'membership', label: 'Memberships' },
  { value: 'payment', label: 'Payments' },
  { value: 'reminder', label: 'Reminders' },
]
const actionOptions: Array<{ value: 'all' | ActivityAction; label: string }> = [
  { value: 'all', label: 'All actions' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Updated' },
  { value: 'deleted', label: 'Deleted' },
]

function dateKey(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }).format(date)
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value)
  return `"${String(text).replace(/"/g, '""')}"`
}

function exportCsv(items: GymActivity[]) {
  const headers = ['Timestamp (Asia/Kolkata)', 'Action', 'Entity type', 'Entity ID', 'Summary', 'Old values', 'New values']
  const rows = items.map((item) => [
    formatDateTime(item.createdAt),
    activityActionLabels[item.action],
    activityEntityLabels[item.entityType],
    item.entityId,
    item.summary,
    item.oldValues,
    item.newValues,
  ].map(csvCell).join(','))
  const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n')
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `gym-activity-${dateKey(new Date().toISOString())}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

function DetailValues({ title, values }: { title: string; values: Record<string, unknown> | null }) {
  if (!values || Object.keys(values).length === 0) return null
  return (
    <div className="min-w-0 rounded-lg border border-border bg-background p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <dl className="space-y-2">
        {Object.entries(values).map(([key, value]) => (
          <div key={key} className="grid grid-cols-[minmax(95px,0.6fr)_minmax(0,1fr)] gap-3 text-xs">
            <dt className="break-words font-medium text-muted-foreground">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</dt>
            <dd className="break-words text-foreground">{formatValue(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function ActivityRow({ item }: { item: GymActivity }) {
  const [expanded, setExpanded] = useState(false)
  const tone = item.action === 'created'
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : item.action === 'deleted'
      ? 'bg-rose-50 text-rose-700 ring-rose-200'
      : 'bg-sky-50 text-sky-700 ring-sky-200'

  return (
    <article className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Activity className="size-4" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">{item.summary}</p>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${tone}`}>{activityActionLabels[item.action]}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{activityEntityLabels[item.entityType]}</span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock3 className="size-3" />{formatDateTime(item.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">ID: {item.entityId}</span>
          </p>
        </div>
        <button type="button" className={`${buttonClass} shrink-0`} onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
          {expanded ? 'Hide' : 'Details'}{expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>
      {expanded ? (
        <div className="mt-4 grid gap-3 pl-12 sm:grid-cols-2">
          <DetailValues title="Previous values" values={item.oldValues} />
          <DetailValues title="New values" values={item.newValues} />
          {!item.oldValues && !item.newValues ? <p className="text-xs text-muted-foreground">No field-level values were recorded for this event.</p> : null}
        </div>
      ) : null}
    </article>
  )
}

export function ActivityPage() {
  const { activity } = useActivity()
  const [query, setQuery] = useState('')
  const [entityFilter, setEntityFilter] = useState<'all' | ActivityEntityType>('all')
  const [actionFilter, setActionFilter] = useState<'all' | ActivityAction>('all')
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d' | '90d'>('30d')

  const filtered = useMemo(() => {
    const today = dateKey(new Date().toISOString())
    const todayDate = new Date(`${today}T00:00:00Z`)
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : null
    const start = days === null ? null : new Date(todayDate.getTime() - (days - 1) * 86_400_000).toISOString().slice(0, 10)
    const normalizedQuery = query.trim().toLowerCase()

    return activity.filter((item) => {
      const matchesEntity = entityFilter === 'all' || item.entityType === entityFilter
      const matchesAction = actionFilter === 'all' || item.action === actionFilter
      const itemDate = dateKey(item.createdAt)
      const matchesDate = !start || (itemDate >= start && itemDate <= today)
      const haystack = `${item.summary} ${item.entityId} ${item.entityType} ${JSON.stringify(item.oldValues)} ${JSON.stringify(item.newValues)}`.toLowerCase()
      return matchesEntity && matchesAction && matchesDate && haystack.includes(normalizedQuery)
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [activity, query, entityFilter, actionFilter, dateRange])

  const createdCount = filtered.filter((item) => item.action === 'created').length
  const updatedCount = filtered.filter((item) => item.action === 'updated').length
  const deletedCount = filtered.filter((item) => item.action === 'deleted').length

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">System</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Activity Log</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">A chronological record of changes made across members, plans, memberships, payments, and reminders.</p>
        </div>
        <button type="button" className={buttonClass} onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}>
          <ArrowDownToLine className="size-4" />Export CSV
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Events shown" value={filtered.length} detail="After applying filters" icon={Activity} />
        <Metric label="Created" value={createdCount} detail="New records" icon={Activity} />
        <Metric label="Updated" value={updatedCount} detail="Changed records" icon={Activity} />
        <Metric label="Deleted" value={deletedCount} detail="Removed records" icon={Activity} />
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between sm:p-5">
          <div><h2 className="font-semibold text-foreground">Recent activity</h2><p className="mt-0.5 text-xs text-muted-foreground">Newest events appear first · Times shown in Asia/Kolkata</p></div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1fr)_150px_140px_130px]">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input className={`${inputClass} pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search activity" aria-label="Search activity" /></div>
            <select className={inputClass} value={entityFilter} onChange={(event) => setEntityFilter(event.target.value as 'all' | ActivityEntityType)} aria-label="Filter by entity">{entityOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            <select className={inputClass} value={actionFilter} onChange={(event) => setActionFilter(event.target.value as 'all' | ActivityAction)} aria-label="Filter by action">{actionOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            <select className={inputClass} value={dateRange} onChange={(event) => setDateRange(event.target.value as 'all' | '7d' | '30d' | '90d')} aria-label="Filter by date"> <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All time</option></select>
          </div>
        </div>

        {filtered.length ? (
          <div className="divide-y divide-border">
            {filtered.map((item) => <ActivityRow key={item.id} item={item} />)}
          </div>
        ) : (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><CalendarDays className="size-5" /></div>
            <h3 className="mt-3 font-semibold text-foreground">{activity.length ? 'No matching activity' : 'No activity recorded yet'}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{activity.length ? 'Try a different search term, date range, or filter.' : 'Changes made in the Members, Plans, Memberships, Payments, and Reminders modules will appear here during this demo session.'}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground"><span>{filtered.length} of {activity.length} events shown</span><span>In-memory demo activity · Resets on refresh</span></div>
      </section>

      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><Clock3 className="mt-0.5 size-3.5 shrink-0" />This first-release Activity Log observes frontend state changes and keeps them in memory. It is not yet a persisted security audit trail; production audit records must be written server-side to the <code className="font-mono">audit_logs</code> table.</p>
    </div>
  )
}

function Metric({ label, value, detail, icon: Icon }: { label: string; value: number; detail: string; icon: typeof Activity }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between"><span className="text-sm font-medium text-muted-foreground">{label}</span><Icon className="size-4 text-muted-foreground" /></div>
      <p className="mt-3 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  )
}
