import { useMemo, useState, type ReactNode } from 'react'
import {
  Activity, CalendarDays, CheckCircle2, Clock3, Download, IndianRupee,
  TrendingUp, Users, UserRoundPlus, Wallet, type LucideIcon,
} from 'lucide-react'
import { useMembers } from '@/pages/members/members-context'
import { formatDate, formatINRFromPaise, getGymToday, type PaymentMethod, type PaymentState } from '@/pages/members/types'
import { useMemberships } from '@/pages/memberships/memberships-context'
import { usePayments } from '@/pages/payments/payments-context'
import { paymentMethodLabels, type GymPayment } from '@/pages/payments/types'

const rangeOptions = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
] as const

type ReportRange = (typeof rangeOptions)[number]['value']
type Bucket = { label: string; startDate: string; revenue: number; members: number }
const dayMs = 86_400_000
const methodOrder: PaymentMethod[] = ['upi', 'cash', 'card', 'bank_transfer', 'cheque', 'online_link', 'other']

const paymentStatusStyles: Record<PaymentState, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  succeeded: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  failed: 'bg-rose-50 text-rose-700 ring-rose-200',
  expired: 'bg-slate-100 text-slate-600 ring-slate-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
}
const paymentStatusLabels: Record<PaymentState, string> = {
  pending: 'Pending', succeeded: 'Succeeded', failed: 'Failed', expired: 'Expired', cancelled: 'Cancelled',
}

function dateKey(value: string | null | undefined): string | null {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10))) return value.slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
function utcDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}
function isoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}
function getPeriod(range: ReportRange, today: string) {
  const end = utcDate(today)
  const start = new Date(end)
  if (range === '12m') {
    start.setUTCDate(1)
    start.setUTCMonth(start.getUTCMonth() - 11)
  } else {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
    start.setUTCDate(start.getUTCDate() - days + 1)
  }
  return { startDate: isoDate(start), endDate: today }
}
function buildBuckets(range: ReportRange, startDate: string, endDate: string): Bucket[] {
  const start = utcDate(startDate)
  const end = utcDate(endDate)
  const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / dayMs) + 1)
  const count = range === '7d' ? 7 : range === '30d' ? 5 : range === '90d' ? 6 : 12
  return Array.from({ length: count }, (_, index) => {
    const bucketStart = new Date(start.getTime() + Math.floor(index * totalDays / count) * dayMs)
    const label = range === '7d'
      ? new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(bucketStart)
      : range === '12m'
        ? new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(bucketStart)
        : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(bucketStart)
    return { label, startDate: isoDate(bucketStart), revenue: 0, members: 0 }
  })
}
function bucketIndex(value: string, startDate: string, endDate: string, count: number): number {
  const dayOffset = Math.floor((utcDate(value).getTime() - utcDate(startDate).getTime()) / dayMs)
  const totalDays = Math.max(1, Math.floor((utcDate(endDate).getTime() - utcDate(startDate).getTime()) / dayMs) + 1)
  return Math.min(count - 1, Math.max(0, Math.ceil((dayOffset + 1) * count / totalDays) - 1))
}

function StatCard({ label, value, helper, icon: Icon, tone = 'lime' }: {
  label: string; value: string; helper: string; icon: LucideIcon
  tone?: 'lime' | 'blue' | 'violet' | 'amber'
}) {
  const tones = {
    lime: 'bg-lime-50 text-lime-700', blue: 'bg-sky-50 text-sky-700',
    violet: 'bg-violet-50 text-violet-700', amber: 'bg-amber-50 text-amber-700',
  }
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-medium text-muted-foreground">{label}</p><p className="mt-2 truncate text-2xl font-semibold tracking-tight text-foreground">{value}</p></div>
        <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="size-5" /></span>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{helper}</p>
    </div>
  )
}
function SectionCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-4 py-4 sm:px-5"><h2 className="text-sm font-semibold text-foreground">{title}</h2>{description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}</div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}
function RevenueChart({ buckets }: { buckets: Bucket[] }) {
  const width = 760, height = 220, left = 12, right = 12, top = 16, bottom = 34
  const chartWidth = width - left - right, chartHeight = height - top - bottom
  const max = Math.max(1, ...buckets.map((bucket) => bucket.revenue))
  const points = buckets.map((bucket, index) => ({
    x: left + (buckets.length === 1 ? chartWidth / 2 : index * chartWidth / (buckets.length - 1)),
    y: top + chartHeight - (bucket.revenue / max) * chartHeight,
    bucket,
  }))
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `${left},${top + chartHeight} ${line} ${left + chartWidth},${top + chartHeight}`
  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground"><span>Collected revenue</span><span>INR</span></div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Revenue trend chart" className="h-56 w-full overflow-visible">
        {[0, 1, 2, 3].map((index) => {
          const y = top + chartHeight * index / 3
          return <line key={index} x1={left} x2={width - right} y1={y} y2={y} stroke="currentColor" opacity="0.10" strokeDasharray="4 5" />
        })}
        <polygon points={area} fill="#a3e635" opacity="0.14" />
        <polyline points={line} fill="none" stroke="#65a30d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => <g key={`${point.bucket.startDate}-${index}`}><circle cx={point.x} cy={point.y} r="4" fill="#65a30d" stroke="white" strokeWidth="2" /><text x={point.x} y={height - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.65">{point.bucket.label}</text></g>)}
      </svg>
      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><span className="inline-block size-2 rounded-full bg-lime-600" /> Revenue from successful payments only</div>
    </div>
  )
}
function MemberGrowthChart({ buckets }: { buckets: Bucket[] }) {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.members))
  return (
    <div className="flex h-36 items-end gap-2 pt-2">
      {buckets.map((bucket) => (
        <div key={bucket.startDate} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
          <span className="text-[11px] font-medium tabular-nums text-muted-foreground">{bucket.members}</span>
          <div className="flex h-24 w-full items-end overflow-hidden rounded-md bg-muted/70">
            <div className="w-full rounded-md bg-lime-500 transition-all" style={{ height: `${Math.max(bucket.members ? 8 : 0, bucket.members / max * 100)}%` }} />
          </div>
          <span className="text-[10px] text-muted-foreground">{bucket.label}</span>
        </div>
      ))}
    </div>
  )
}

function exportReportCsv(
  startDate: string, endDate: string, payments: GymPayment[],
  memberNames: Map<string, string>, membershipMemberIds: Map<string, string>,
) {
  const quote = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
  const rows: (string | number)[][] = [
    ['Gym dashboard report', `${startDate} to ${endDate}`], [],
    ['Payment ID', 'Member', 'Date created', 'Paid date', 'Method', 'Status', 'Amount (INR)', 'Reference'],
    ...payments.map((payment) => {
      const memberId = membershipMemberIds.get(payment.membershipId) ?? ''
      return [payment.id, memberNames.get(memberId) ?? 'Unknown member', payment.createdAt, payment.paidAt ?? '', paymentMethodLabels[payment.method], payment.status, (payment.amountPaise / 100).toFixed(2), payment.reference ?? '']
    }),
  ]
  const csv = rows.map((row) => row.map(quote).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `gym-report-${startDate}-to-${endDate}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
function EmptyState({ text }: { text: string }) {
  return <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 text-center"><div className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Wallet className="size-4" /></div><p className="mt-2 text-sm text-muted-foreground">{text}</p></div>
}

export function ReportsPage() {
  const [range, setRange] = useState<ReportRange>('30d')
  const { members } = useMembers()
  const { memberships } = useMemberships()
  const { payments } = usePayments()
  const today = getGymToday()
  const period = useMemo(() => getPeriod(range, today), [range, today])
  const memberById = useMemo(() => new Map(members.map((member) => [member.id, member] as const)), [members])
  const membershipById = useMemo(() => new Map(memberships.map((membership) => [membership.id, membership] as const)), [memberships])
  const membershipMemberIds = useMemo(() => new Map(memberships.map((membership) => [membership.id, membership.memberId] as const)), [memberships])
  const memberNames = useMemo(() => new Map(members.map((member) => [member.id, member.fullName] as const)), [members])

  const report = useMemo(() => {
    const inPeriod = (value: string | null | undefined) => {
      const key = dateKey(value)
      return Boolean(key && key >= period.startDate && key <= period.endDate)
    }
    const periodPayments = payments.filter((payment) => inPeriod(payment.createdAt))
    const successfulPayments = payments.filter((payment) => payment.status === 'succeeded' && inPeriod(payment.paidAt))
    const revenuePaise = successfulPayments.reduce((sum, payment) => sum + payment.amountPaise, 0)
    const newMembers = members.filter((member) => inPeriod(member.joinedAt)).length
    const activeMemberships = memberships.filter((membership) => membership.status === 'paid' && membership.startDate <= today && membership.endDate >= today)
    const pendingMemberships = memberships.filter((membership) => membership.status === 'pending_payment')
    const expiredMemberships = memberships.filter((membership) => membership.status === 'paid' && membership.endDate < today)
    const upcomingMemberships = memberships.filter((membership) => membership.status === 'paid' && membership.startDate > today)
    const cancelledMemberships = memberships.filter((membership) => membership.status === 'cancelled')
    const expiringMemberships = memberships
      .filter((membership) => membership.status === 'paid' && membership.endDate >= today)
      .filter((membership) => Math.floor((utcDate(membership.endDate).getTime() - utcDate(today).getTime()) / dayMs) <= 7)
      .sort((a, b) => a.endDate.localeCompare(b.endDate))
    const buckets = buildBuckets(range, period.startDate, period.endDate)
    for (const payment of successfulPayments) {
      const key = dateKey(payment.paidAt)
      if (key) buckets[bucketIndex(key, period.startDate, period.endDate, buckets.length)].revenue += payment.amountPaise / 100
    }
    for (const member of members) {
      const key = dateKey(member.joinedAt)
      if (key && key >= period.startDate && key <= period.endDate) buckets[bucketIndex(key, period.startDate, period.endDate, buckets.length)].members += 1
    }
    const methodTotals = methodOrder
      .map((method) => ({ method, amount: successfulPayments.filter((payment) => payment.method === method).reduce((sum, payment) => sum + payment.amountPaise, 0) }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount)
    const planTotals = new Map<string, { count: number; revenue: number }>()
    for (const payment of successfulPayments) {
      const membership = membershipById.get(payment.membershipId)
      if (!membership) continue
      const current = planTotals.get(membership.planName) ?? { count: 0, revenue: 0 }
      current.count += 1
      current.revenue += payment.amountPaise
      planTotals.set(membership.planName, current)
    }
    const topPlans = [...planTotals.entries()].map(([name, values]) => ({ name, ...values })).sort((a, b) => b.count - a.count || b.revenue - a.revenue).slice(0, 5)
    const recentPayments = [...periodPayments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 7)
    return {
      periodPayments, successfulPayments, revenuePaise, newMembers, activeMemberships,
      pendingMemberships, expiredMemberships, upcomingMemberships, cancelledMemberships, expiringMemberships,
      buckets, methodTotals, topPlans, recentPayments,
      averagePaymentPaise: successfulPayments.length ? Math.round(revenuePaise / successfulPayments.length) : 0,
      successRate: periodPayments.length ? Math.round(periodPayments.filter((payment) => payment.status === 'succeeded').length / periodPayments.length * 100) : 0,
    }
  }, [members, memberships, payments, period.endDate, period.startDate, range, today, membershipById])

  const maxMethodAmount = Math.max(1, ...report.methodTotals.map((item) => item.amount))
  const maxPlanCount = Math.max(1, ...report.topPlans.map((item) => item.count))
  const rangeLabel = rangeOptions.find((option) => option.value === range)?.label ?? '30 days'
  const allTimeRevenue = payments.filter((payment) => payment.status === 'succeeded').reduce((sum, payment) => sum + payment.amountPaise, 0)

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-lime-700">Insights</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Reports</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Track collections, membership activity, and member growth from your dashboard records.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            {rangeOptions.map((option) => <button key={option.value} type="button" onClick={() => setRange(option.value)} aria-pressed={range === option.value} className={`rounded-md px-3 py-2 text-xs font-medium transition ${range === option.value ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>{option.label}</button>)}
          </div>
          <button type="button" onClick={() => exportReportCsv(period.startDate, period.endDate, report.periodPayments, memberNames, membershipMemberIds)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-[0.97]"><Download className="size-4" /> Export payments CSV</button>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-4" /><span>{formatDate(period.startDate)} – {formatDate(period.endDate)}</span><span className="text-border">•</span><span>All figures use Asia/Kolkata calendar dates.</span></div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected revenue" value={formatINRFromPaise(report.revenuePaise)} helper={`${report.successfulPayments.length} successful payments in this period`} icon={IndianRupee} tone="lime" />
        <StatCard label="New members" value={String(report.newMembers)} helper={`Joined during the last ${rangeLabel.toLowerCase()}`} icon={UserRoundPlus} tone="blue" />
        <StatCard label="Active memberships" value={String(report.activeMemberships.length)} helper="Paid memberships active today" icon={Users} tone="violet" />
        <StatCard label="Payment success rate" value={`${report.successRate}%`} helper={`${report.periodPayments.length} payment records created in this period`} icon={CheckCircle2} tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <SectionCard title="Revenue trend" description={`Successful payment collections over the selected ${rangeLabel.toLowerCase()}.`}>
          {report.successfulPayments.length ? <RevenueChart buckets={report.buckets} /> : <div className="flex min-h-56 flex-col items-center justify-center text-center"><div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground"><TrendingUp className="size-5" /></div><p className="mt-3 text-sm font-medium text-foreground">No collected revenue in this period</p><p className="mt-1 text-xs text-muted-foreground">Successful payments will appear here once recorded.</p></div>}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4"><div><p className="text-xs text-muted-foreground">Average payment</p><p className="mt-1 text-lg font-semibold text-foreground">{formatINRFromPaise(report.averagePaymentPaise)}</p></div><div><p className="text-xs text-muted-foreground">All-time collected</p><p className="mt-1 text-lg font-semibold text-foreground">{formatINRFromPaise(allTimeRevenue)}</p></div></div>
        </SectionCard>
        <SectionCard title="Membership snapshot" description="Current membership position, independent of the selected report period.">
          <div className="space-y-4">
            {[
              { label: 'Active', count: report.activeMemberships.length, color: 'bg-lime-500' },
              { label: 'Pending payment', count: report.pendingMemberships.length, color: 'bg-amber-400' },
              { label: 'Upcoming', count: report.upcomingMemberships.length, color: 'bg-sky-500' },
              { label: 'Expired', count: report.expiredMemberships.length, color: 'bg-slate-400' },
              { label: 'Cancelled', count: report.cancelledMemberships.length, color: 'bg-rose-400' },
            ].map((item) => <div key={item.label}><div className="mb-1.5 flex items-center justify-between text-sm"><span className="text-muted-foreground">{item.label}</span><span className="font-semibold tabular-nums text-foreground">{item.count}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, item.count / Math.max(1, memberships.length) * 100)}%` }} /></div></div>)}
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-4"><div><p className="text-xs text-muted-foreground">Total memberships</p><p className="mt-1 text-xl font-semibold text-foreground">{memberships.length}</p></div><div><p className="text-xs text-muted-foreground">Expiring in 7 days</p><p className="mt-1 text-xl font-semibold text-foreground">{report.expiringMemberships.length}</p></div></div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Collections by payment method" description="Successful payments in the selected period.">
          {report.methodTotals.length ? <div className="space-y-4">{report.methodTotals.map((item) => <div key={item.method}><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="text-foreground">{paymentMethodLabels[item.method]}</span><span className="font-semibold tabular-nums text-foreground">{formatINRFromPaise(item.amount)}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-lime-500" style={{ width: `${item.amount / maxMethodAmount * 100}%` }} /></div></div>)}</div> : <EmptyState text="No successful payments to break down yet." />}
        </SectionCard>
        <SectionCard title="Top-performing plans" description="Ranked by successful payments recorded in the selected period.">
          {report.topPlans.length ? <div className="space-y-4">{report.topPlans.map((plan, index) => <div key={plan.name} className="flex items-center gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground">{index + 1}</span><div className="min-w-0 flex-1"><div className="mb-1.5 flex items-center justify-between gap-3"><p className="truncate text-sm font-medium text-foreground">{plan.name}</p><span className="shrink-0 text-xs text-muted-foreground">{plan.count} paid</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-sky-500" style={{ width: `${plan.count / maxPlanCount * 100}%` }} /></div></div><p className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">{formatINRFromPaise(plan.revenue)}</p></div>)}</div> : <EmptyState text="Plan performance appears after successful payments are recorded." />}
        </SectionCard>
      </div>

      <SectionCard title="Member growth" description={`New member registrations during the selected ${rangeLabel.toLowerCase()}.`}>
        {report.newMembers ? <MemberGrowthChart buckets={report.buckets} /> : <EmptyState text="New member registrations will appear here." />}
      </SectionCard>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)]">
        <SectionCard title="Recent payment activity" description={`Latest payment records created from ${formatDate(period.startDate)} to ${formatDate(period.endDate)}.`}>
          {report.recentPayments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="pb-3 font-medium">Member</th><th className="pb-3 font-medium">Method</th><th className="pb-3 font-medium">Date</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">Amount</th></tr></thead><tbody>{report.recentPayments.map((payment) => {
            const membership = membershipById.get(payment.membershipId)
            const member = membership ? memberById.get(membership.memberId) : undefined
            return <tr key={payment.id} className="border-t border-border"><td className="py-3 pr-3"><p className="font-medium text-foreground">{member?.fullName ?? 'Unknown member'}</p><p className="mt-0.5 text-xs text-muted-foreground">{payment.id}</p></td><td className="py-3 pr-3 text-muted-foreground">{paymentMethodLabels[payment.method]}</td><td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{formatDate(dateKey(payment.createdAt))}</td><td className="py-3 pr-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${paymentStatusStyles[payment.status]}`}>{paymentStatusLabels[payment.status]}</span></td><td className="py-3 text-right font-semibold tabular-nums text-foreground">{formatINRFromPaise(payment.amountPaise)}</td></tr>
          })}</tbody></table></div> : <EmptyState text="No payment records were created during this period." />}
        </SectionCard>
        <SectionCard title="Memberships expiring soon" description="Paid memberships ending within the next seven days, including today.">
          {report.expiringMemberships.length ? <div className="space-y-3">{report.expiringMemberships.slice(0, 6).map((membership) => {
            const member = memberById.get(membership.memberId)
            const daysLeft = Math.max(0, Math.floor((utcDate(membership.endDate).getTime() - utcDate(today).getTime()) / dayMs))
            return <div key={membership.id} className="flex items-center gap-3 rounded-lg border border-border p-3"><div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><Clock3 className="size-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-foreground">{member?.fullName ?? 'Unknown member'}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{membership.planName} · Ends {formatDate(membership.endDate)}</p></div><span className="shrink-0 text-xs font-semibold text-amber-700">{daysLeft === 0 ? 'Today' : `${daysLeft}d left`}</span></div>
          })}</div> : <EmptyState text="No paid memberships are due to expire in the next seven days." />}
        </SectionCard>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground"><Activity className="mt-0.5 size-4 shrink-0" /><p>Reports are calculated from the current in-memory dashboard records. Revenue counts successful payments by their paid date; payment activity uses record creation date. Data will become persistent and suitable for accounting exports once the backend is connected.</p></div>
    </div>
  )
}
