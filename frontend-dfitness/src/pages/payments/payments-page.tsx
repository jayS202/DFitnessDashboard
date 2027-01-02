import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  Link2,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Smartphone,
  UserRound,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useDashboardNavigation } from '@/components/watermelon/capitalio-dashboard/components/capitalio/navigation'
import { useMembers } from '@/pages/members/members-context'
import { formatDate, formatINRFromPaise, getGymToday, type Member, type PaymentMethod, type PaymentState } from '@/pages/members/types'
import { useMemberships } from '@/pages/memberships/memberships-context'
import type { GymMembership } from '@/pages/memberships/types'
import { usePayments } from './payments-context'
import { useSettings } from '@/pages/settings/settings-context'
import type { CreatePaymentInput, GymPayment } from './types'
import { formatPaymentDateTime, getPaymentMonth, paymentMethodLabels, paymentStatusLabels } from './types'

type StatusFilter = 'all' | PaymentState
type MethodFilter = 'all' | PaymentMethod
type SortOption = 'newest' | 'oldest' | 'amount-high' | 'amount-low'

const fieldClass = 'mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const primaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-95 disabled:pointer-events-none disabled:opacity-50'
const secondaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'
const iconButton = 'inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

const statusClasses: Record<PaymentState, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  succeeded: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  failed: 'border-rose-200 bg-rose-50 text-rose-700',
  expired: 'border-slate-200 bg-slate-100 text-slate-600',
  cancelled: 'border-slate-200 bg-slate-100 text-slate-600',
}

const methodIcons: Record<PaymentMethod, LucideIcon> = {
  cash: Banknote,
  upi: Smartphone,
  card: CreditCard,
  bank_transfer: Landmark,
  cheque: FileText,
  other: Wallet,
  online_link: Link2,
}

function StatusBadge({ status }: { status: PaymentState }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses[status]}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {paymentStatusLabels[status]}
    </span>
  )
}

function PageHeading({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Finance</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Payments</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Track collections, payment links and transaction outcomes.</p>
      </div>
      <button type="button" className={primaryButton} onClick={onCreate}>
        <Plus className="size-4" /> Record payment
      </button>
    </div>
  )
}

function StatCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: LucideIcon }) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
      </div>
    </article>
  )
}

function PaymentDialog({
  memberships,
  members,
  onClose,
  onSave,
  onCreated,
}: {
  memberships: GymMembership[]
  members: Member[]
  onClose: () => void
  onSave: (input: CreatePaymentInput) => Promise<GymPayment>
  onCreated: (payment: GymPayment) => void
}) {
  const { settings, isLoading: settingsLoading, loadError: settingsLoadError } = useSettings()
  const [membershipId, setMembershipId] = useState(memberships[0]?.id ?? '')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [chargeAdmissionFee, setChargeAdmissionFee] = useState(false)
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const selectedMembership = memberships.find((item) => item.id === membershipId)
  const selectedMember = members.find((item) => item.id === selectedMembership?.memberId)
  const isOnline = method === 'online_link'
  const admissionFeePaise = chargeAdmissionFee ? settings.admissionFeePaise : 0
  const totalAmountPaise = (selectedMembership?.pricePaise ?? 0) + admissionFeePaise

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!selectedMembership) {
      setError('Select a membership awaiting payment.')
      return
    }
    if (settingsLoading || settingsLoadError) {
      setError(settingsLoading
        ? 'Gym settings are still loading. Please try again in a moment.'
        : 'Gym settings could not be loaded. Refresh the page before recording this payment so the configured admission fee is not missed.')
      return
    }
    setSaving(true)
    try {
      const payment = await onSave({ membershipId, method, reference, notes, chargeAdmissionFee: chargeAdmissionFee && settings.admissionFeePaise > 0 })
      onCreated(payment)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create the payment record.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="payment-dialog-title" className="max-h-[min(92vh,760px)] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 id="payment-dialog-title" className="text-lg font-semibold text-foreground">Record a payment</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose a pending membership and record how it will be paid.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Close dialog"><X className="size-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-5 py-5 sm:px-6">
          <div>
            <label htmlFor="payment-membership" className="text-sm font-medium text-foreground">Membership <span className="text-rose-600">*</span></label>
            <div className="relative">
              <select id="payment-membership" className={`${fieldClass} appearance-none pr-9`} value={membershipId} onChange={(event) => setMembershipId(event.target.value)} disabled={!memberships.length}>
                {memberships.length ? memberships.map((membership) => {
                  const member = members.find((item) => item.id === membership.memberId)
                  return <option key={membership.id} value={membership.id}>{member?.fullName ?? 'Unknown member'} · {membership.planName} · {formatINRFromPaise(membership.pricePaise)}</option>
                }) : <option value="">No eligible memberships</option>}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            {selectedMembership && selectedMember ? <p className="mt-1.5 text-xs text-muted-foreground">{selectedMember.phone} · Membership period {formatDate(selectedMembership.startDate)} – {formatDate(selectedMembership.endDate)}</p> : null}
            {!memberships.length ? <p className="mt-2 rounded-lg bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">There are no memberships currently available for a new payment. Create a membership first, or cancel an existing pending online link before recording an alternative payment.</p> : null}
          </div>

          {settingsLoadError ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800">
              Gym settings could not be loaded. Payment recording is disabled until the configured admission fee can be verified. Refresh the page to retry.
            </div>
          ) : null}

          {selectedMembership ? (
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Membership amount</span>
                <span className="font-semibold text-foreground">{formatINRFromPaise(selectedMembership.pricePaise)}</span>
              </div>
              {settings.admissionFeePaise > 0 ? (
                <label className="flex cursor-pointer items-start justify-between gap-3 border-y border-primary/10 py-3">
                  <span className="flex items-start gap-2.5">
                    <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={chargeAdmissionFee} onChange={(event) => setChargeAdmissionFee(event.target.checked)} disabled={settingsLoading} />
                    <span>
                      <span className="block text-sm font-medium text-foreground">Apply admission fee</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">Optional fee configured in Gym Settings</span>
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-sm font-medium text-foreground">{formatINRFromPaise(settings.admissionFeePaise)}</span>
                </label>
              ) : (
                <p className="border-y border-primary/10 py-3 text-xs text-muted-foreground">No admission fee is configured. Only the membership amount will be collected.</p>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">Total amount</span>
                <span className="text-2xl font-bold tracking-tight text-foreground">{formatINRFromPaise(totalAmountPaise)}</span>
              </div>
              <p className="text-xs text-muted-foreground">The fee is saved as a separate amount snapshot. The total cannot be edited manually.</p>
            </div>
          ) : null}

          <div>
            <label htmlFor="payment-method" className="text-sm font-medium text-foreground">Payment method <span className="text-rose-600">*</span></label>
            <div className="relative">
              <select id="payment-method" className={`${fieldClass} appearance-none pr-9`} value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other offline method</option>
                <option value="online_link">Online payment request (gateway not configured)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {isOnline ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
              <p className="font-semibold">Online gateway not configured</p>
              <p className="mt-1">This creates a persisted pending payment request only. It does not generate a checkout URL or collect money. The membership will remain unpaid until a configured provider confirms payment through a verified webhook.</p>
            </div>
          ) : (
            <div>
              <label htmlFor="payment-reference" className="text-sm font-medium text-foreground">Receipt / transaction reference <span className="text-muted-foreground">(optional)</span></label>
              <input id="payment-reference" className={fieldClass} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. UPI reference, receipt number" maxLength={120} />
              <p className="mt-1.5 text-xs text-muted-foreground">Recording an offline payment immediately records it as succeeded in the database and marks the membership paid.</p>
            </div>
          )}

          <div>
            <label htmlFor="payment-notes" className="text-sm font-medium text-foreground">Notes <span className="text-muted-foreground">(optional)</span></label>
            <textarea id="payment-notes" className={`${fieldClass} min-h-20 resize-y`} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add an internal note about this payment..." maxLength={1000} />
          </div>

          {error ? <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</div> : null}

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
            <button type="submit" className={primaryButton} disabled={!memberships.length || saving || settingsLoading || Boolean(settingsLoadError)}>
              {isOnline ? <Link2 className="size-4" /> : <CheckCircle2 className="size-4" />}
              {saving ? 'Saving…' : isOnline ? 'Create pending payment request' : 'Record successful payment'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function PaymentDirectory({
  payments,
  memberships,
  members,
  onCreate,
  onView,
}: {
  payments: GymPayment[]
  memberships: GymMembership[]
  members: Member[]
  onCreate: () => void
  onView: (payment: GymPayment) => void
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [page, setPage] = useState(1)
  const pageSize = 8
  const memberById = useMemo(() => new Map<string, Member>(members.map((member) => [member.id, member] as const)), [members])
  const membershipById = useMemo(() => new Map<string, GymMembership>(memberships.map((membership) => [membership.id, membership] as const)), [memberships])

  const succeeded = payments.filter((payment) => payment.status === 'succeeded')
  const collectedTotal = succeeded.reduce((sum, payment) => sum + payment.amountPaise, 0)
  const monthKey = getGymToday().slice(0, 7)
  const monthTotal = succeeded.reduce((sum, payment) => sum + (getPaymentMonth(payment.paidAt) === monthKey ? payment.amountPaise : 0), 0)
  const pendingCount = payments.filter((payment) => payment.status === 'pending').length
  const exceptionCount = payments.filter((payment) => payment.status === 'failed' || payment.status === 'expired').length

  const filteredPayments = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const filtered = payments.filter((payment) => {
      const membership = membershipById.get(payment.membershipId)
      const member = membership ? memberById.get(membership.memberId) : undefined
      const searchable = [payment.id, payment.reference ?? '', payment.providerPaymentId ?? '', payment.providerLinkId ?? '', membership?.planName ?? '', member?.fullName ?? '', member?.phone ?? ''].join(' ').toLowerCase()
      const matchesQuery = !normalized || searchable.includes(normalized)
      const matchesStatus = statusFilter === 'all' || payment.status === statusFilter
      const matchesMethod = methodFilter === 'all' || payment.method === methodFilter
      return matchesQuery && matchesStatus && matchesMethod
    })

    return filtered.sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt)
      if (sortBy === 'amount-high') return b.amountPaise - a.amountPaise
      if (sortBy === 'amount-low') return a.amountPaise - b.amountPaise
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [payments, membershipById, memberById, query, statusFilter, methodFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visiblePayments = filteredPayments.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const rangeStart = filteredPayments.length ? (currentPage - 1) * pageSize + 1 : 0
  const rangeEnd = Math.min(currentPage * pageSize, filteredPayments.length)

  function resetFilters() {
    setQuery('')
    setStatusFilter('all')
    setMethodFilter('all')
    setSortBy('newest')
    setPage(1)
  }

  return (
    <section className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
      <PageHeading onCreate={onCreate} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total collected" value={formatINRFromPaise(collectedTotal)} detail={`${succeeded.length} successful transactions, including admission fees`} icon={CircleDollarSign} />
        <StatCard label="Collected this month" value={formatINRFromPaise(monthTotal)} detail="Successful payments in the current gym month" icon={Wallet} />
        <StatCard label="Awaiting payment" value={String(pendingCount)} detail="Pending online payment attempts" icon={Clock3} />
        <StatCard label="Failed / expired" value={String(exceptionCount)} detail="Transactions needing review" icon={AlertCircle} />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center xl:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-foreground">Transactions</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Search and review payments recorded for gym memberships.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <label className="relative min-w-0 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input className={`${fieldClass} mt-0 pl-9`} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search member or reference" aria-label="Search payments" />
            </label>
            <label className="relative">
              <select className={`${fieldClass} mt-0 min-w-36 appearance-none pr-9`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setPage(1) }} aria-label="Filter payment status">
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="succeeded">Succeeded</option>
                <option value="failed">Failed</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <label className="relative">
              <select className={`${fieldClass} mt-0 min-w-40 appearance-none pr-9`} value={methodFilter} onChange={(event) => { setMethodFilter(event.target.value as MethodFilter); setPage(1) }} aria-label="Filter payment method">
                <option value="all">All methods</option>
                {Object.entries(paymentMethodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <label className="relative">
              <select className={`${fieldClass} mt-0 min-w-36 appearance-none pr-9`} value={sortBy} onChange={(event) => { setSortBy(event.target.value as SortOption); setPage(1) }} aria-label="Sort payments">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="amount-high">Amount: high to low</option>
                <option value="amount-low">Amount: low to high</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <p className="text-sm font-medium text-foreground">Payment history <span className="ml-1 text-muted-foreground">({filteredPayments.length})</span></p>
          {(query || statusFilter !== 'all' || methodFilter !== 'all' || sortBy !== 'newest') ? <button type="button" onClick={resetFilters} className="text-xs font-semibold text-primary hover:underline">Clear filters</button> : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="bg-muted/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-3.5">Member / membership</th>
                <th className="px-4 py-3.5">Reference</th>
                <th className="px-4 py-3.5">Method</th>
                <th className="px-4 py-3.5">Created</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visiblePayments.map((payment) => {
                const membership = membershipById.get(payment.membershipId)
                const member = membership ? memberById.get(membership.memberId) : undefined
                const MethodIcon = methodIcons[payment.method]
                return (
                  <tr key={payment.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-5 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserRound className="size-4" /></span>
                        <div className="min-w-0">
                          <p className="max-w-52 truncate text-sm font-semibold text-foreground">{member?.fullName ?? 'Unknown member'}</p>
                          <p className="mt-0.5 max-w-52 truncate text-xs text-muted-foreground">{membership?.planName ?? 'Membership not found'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-muted-foreground">{payment.reference ?? payment.id}</td>
                    <td className="px-4 py-3.5"><span className="inline-flex items-center gap-2 text-sm text-foreground"><MethodIcon className="size-4 text-muted-foreground" />{paymentMethodLabels[payment.method]}</span></td>
                    <td className="px-4 py-3.5 text-sm text-muted-foreground">{formatPaymentDateTime(payment.createdAt)}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-foreground"><span>{formatINRFromPaise(payment.amountPaise)}</span>{payment.admissionFeePaise > 0 ? <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">Includes {formatINRFromPaise(payment.admissionFeePaise)} admission fee</span> : null}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={payment.status} /></td>
                    <td className="px-4 py-3.5 text-right"><button type="button" className={iconButton} title="View payment" aria-label={`View payment ${payment.id}`} onClick={() => onView(payment)}><ExternalLink className="size-4" /></button></td>
                  </tr>
                )
              })}
              {!visiblePayments.length ? (
                <tr><td colSpan={7} className="px-6 py-16 text-center">
                  <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><ReceiptText className="size-6" /></span>
                  <p className="mt-3 font-semibold text-foreground">No payments found</p>
                  <p className="mt-1 text-sm text-muted-foreground">Try another search or adjust your filters.</p>
                  <button type="button" onClick={resetFilters} className="mt-3 text-sm font-semibold text-primary">Clear filters</button>
                </td></tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-xs text-muted-foreground">Showing <span className="font-semibold text-foreground">{rangeStart}–{rangeEnd}</span> of <span className="font-semibold text-foreground">{filteredPayments.length}</span> transactions</p>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button type="button" className={iconButton} aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft className="size-4" /></button>
            <span className="min-w-20 text-center text-xs text-muted-foreground">Page {currentPage} of {totalPages}</span>
            <button type="button" className={iconButton} aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}><ArrowRight className="size-4" /></button>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-5 text-muted-foreground">Collections include only successful payments. Pending, failed, expired and cancelled attempts are not counted as revenue. Online payment confirmations must come from a verified provider webhook in production.</p>
      </div>
    </section>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border bg-card p-3.5"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1.5 break-words text-sm font-semibold text-foreground">{value || '—'}</p></div>
}

function PaymentDetails({
  payment,
  membership,
  member,
  onBack,
  onCancelPending,
  onCreateAnother,
  onOpenMember,
}: {
  payment: GymPayment
  membership?: GymMembership
  member?: Member
  onBack: () => void
  onCancelPending: () => Promise<void>
  onCreateAnother: () => void
  onOpenMember: () => void
}) {
  const canRetry = membership?.status === 'pending_payment' && ['failed', 'expired', 'cancelled'].includes(payment.status)
  const isPendingLink = payment.status === 'pending' && payment.method === 'online_link'

  return (
    <section className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" /> Back to payments</button>
        {canRetry ? <button type="button" className={primaryButton} onClick={onCreateAnother}><RefreshCw className="size-4" /> Create another payment</button> : null}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Payment details</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{formatINRFromPaise(payment.amountPaise)}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Transaction {payment.id}</p>
          </div>
          <StatusBadge status={payment.status} />
        </div>
        <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
          <InfoItem label="Payment method" value={paymentMethodLabels[payment.method]} />
          <InfoItem label="Created at" value={formatPaymentDateTime(payment.createdAt)} />
          <InfoItem label="Paid at" value={formatPaymentDateTime(payment.paidAt)} />
        </div>
      </div>

      {isPendingLink ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-amber-950">Online payment request pending</h2>
              <p className="mt-1 text-sm leading-5 text-amber-900">No payment gateway is configured yet, so this record has no checkout URL. The membership remains unpaid. A future gateway integration will confirm success only after verifying the provider's signed webhook.</p>
              {payment.paymentLinkUrl ? <p className="mt-3 break-all rounded-lg border border-amber-200 bg-white/70 p-2 text-xs text-amber-950">Provider URL: {payment.paymentLinkUrl}</p> : <p className="mt-2 text-xs text-amber-900">Checkout URL unavailable until a payment provider is configured.</p>}
              {payment.linkExpiresAt ? <p className="mt-2 text-xs text-amber-900">Link expiry: {formatPaymentDateTime(payment.linkExpiresAt)}</p> : null}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-amber-200 pt-4">
            <button type="button" className={secondaryButton} onClick={() => void onCancelPending()}>Cancel pending request</button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Member and membership</h2>
          <div className="mt-4 flex items-center gap-3 rounded-lg bg-muted/50 p-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><UserRound className="size-5" /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-foreground">{member?.fullName ?? 'Member unavailable'}</p><p className="mt-0.5 text-xs text-muted-foreground">{member?.phone ?? '—'}</p></div>
            {member ? <button type="button" className={iconButton} onClick={onOpenMember} aria-label="Open member profile"><ExternalLink className="size-4" /></button> : null}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <InfoItem label="Plan" value={membership?.planName ?? 'Membership unavailable'} />
            <InfoItem label="Membership ID" value={payment.membershipId} />
            <InfoItem label="Membership start" value={membership ? formatDate(membership.startDate) : '—'} />
            <InfoItem label="Membership end" value={membership ? formatDate(membership.endDate) : '—'} />
            <InfoItem label="Membership status" value={membership?.status.replaceAll('_', ' ') ?? '—'} />
            <InfoItem label="Membership amount" value={membership ? formatINRFromPaise(membership.pricePaise) : '—'} />
            <InfoItem label="Admission fee" value={formatINRFromPaise(payment.admissionFeePaise)} />
            <InfoItem label="Total payment" value={formatINRFromPaise(payment.amountPaise)} />
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold text-foreground">Transaction information</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <InfoItem label="Receipt / reference" value={payment.reference ?? 'Not provided'} />
            <InfoItem label="Currency" value={payment.currency} />
            <InfoItem label="Provider" value={payment.provider ?? (payment.method === 'online_link' ? 'Not configured' : 'Offline')} />
            <InfoItem label="Provider payment ID" value={payment.providerPaymentId ?? '—'} />
            <InfoItem label="Provider link ID" value={payment.providerLinkId ?? '—'} />
            <InfoItem label="Last updated" value={formatPaymentDateTime(payment.updatedAt)} />
          </div>
          {payment.failureReason ? <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3"><p className="text-xs font-semibold text-rose-800">Failure reason</p><p className="mt-1 text-sm text-rose-700">{payment.failureReason}</p></div> : null}
          {payment.notes ? <div className="mt-4 rounded-lg bg-muted/50 p-3"><p className="text-xs font-semibold text-muted-foreground">Internal notes</p><p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{payment.notes}</p></div> : null}
        </section>
      </div>

      <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-semibold text-foreground">Payment timeline</h2>
        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-3"><span className="mt-0.5 flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground"><ReceiptText className="size-3.5" /></span><div><p className="text-sm font-medium text-foreground">Payment record created</p><p className="mt-0.5 text-xs text-muted-foreground">{formatPaymentDateTime(payment.createdAt)}</p></div></div>
          {payment.status !== 'pending' ? <div className="flex items-start gap-3"><span className={`mt-0.5 flex size-7 items-center justify-center rounded-full ${payment.status === 'succeeded' ? 'bg-emerald-50 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>{payment.status === 'succeeded' ? <CheckCircle2 className="size-3.5" /> : <CalendarClock className="size-3.5" />}</span><div><p className="text-sm font-medium text-foreground">{paymentStatusLabels[payment.status]}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatPaymentDateTime(payment.paidAt ?? payment.updatedAt)}</p></div></div> : <div className="flex items-start gap-3"><span className="mt-0.5 flex size-7 items-center justify-center rounded-full bg-amber-50 text-amber-700"><Clock3 className="size-3.5" /></span><div><p className="text-sm font-medium text-foreground">Awaiting payment confirmation</p><p className="mt-0.5 text-xs text-muted-foreground">No successful payment confirmation has been recorded.</p></div></div>}
        </div>
        <p className="mt-4 border-t border-border pt-3 text-[11px] leading-4 text-muted-foreground">This timeline is based on the persisted payment record. Provider event history will be added with the payment gateway webhook integration.</p>
      </section>
    </section>
  )
}

export function PaymentsPage() {
  const { pathname, navigate } = useDashboardNavigation()
  const { payments, isLoading, loadError, refreshPayments, createPayment, cancelPendingPayment } = usePayments()
  const { memberships } = useMemberships()
  const { members } = useMembers()
  const [isCreating, setIsCreating] = useState(false)
  const [preselectedMembershipId, setPreselectedMembershipId] = useState<string | null>(null)

  const segments = pathname.split('/').filter(Boolean)
  const paymentId = segments.length > 1 ? segments[1] : ''
  const selectedPayment = paymentId ? payments.find((item) => item.id === paymentId) : undefined

  const eligibleMemberships = useMemo(() => memberships.filter((membership) => {
    if (membership.status !== 'pending_payment') return false
    const member = members.find((item) => item.id === membership.memberId)
    if (!member || member.archivedAt) return false
    return !payments.some((payment) => payment.membershipId === membership.id && (payment.status === 'pending' || payment.status === 'succeeded'))
  }), [memberships, members, payments])

  const membershipsForDialog = useMemo(() => {
    if (!preselectedMembershipId) return eligibleMemberships
    const eligibleSelected = eligibleMemberships.find((item) => item.id === preselectedMembershipId)
    return eligibleSelected ? [eligibleSelected, ...eligibleMemberships.filter((item) => item.id !== preselectedMembershipId)] : eligibleMemberships
  }, [eligibleMemberships, preselectedMembershipId])

  function openCreate(membershipId?: string) {
    setPreselectedMembershipId(membershipId ?? null)
    setIsCreating(true)
  }

  async function handleCreate(input: CreatePaymentInput) {
    return createPayment(input)
  }

  async function handleCancelPending() {
    if (!selectedPayment) return
    if (!window.confirm('Cancel this pending online payment request?')) return
    try {
      await cancelPendingPayment(selectedPayment.id, 'Cancelled by gym owner')
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Unable to cancel payment request.')
    }
  }

  if (isLoading) {
    return <section className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center p-8 text-sm text-muted-foreground">Loading payment records…</section>
  }

  if (loadError) {
    return <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center p-8 text-center"><AlertCircle className="size-8 text-muted-foreground" /><h1 className="mt-4 text-lg font-semibold text-foreground">Unable to load payments</h1><p className="mt-2 text-sm text-muted-foreground">{loadError}</p><button type="button" onClick={() => void refreshPayments().catch(() => undefined)} className={`${primaryButton} mt-5`}><RefreshCw className="size-4" /> Retry</button></section>
  }

  if (paymentId) {
    if (!selectedPayment) {
      return <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center p-8 text-center"><span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><ReceiptText className="size-7" /></span><h1 className="mt-4 text-xl font-bold text-foreground">Payment not found</h1><p className="mt-2 text-sm text-muted-foreground">This transaction may not exist in the local demonstration data.</p><button type="button" onClick={() => navigate('/payments')} className={`${primaryButton} mt-5`}>Back to payments</button></section>
    }
    const membership = memberships.find((item) => item.id === selectedPayment.membershipId)
    const member = members.find((item) => item.id === membership?.memberId)
    return (
      <>
        <PaymentDetails
          payment={selectedPayment}
          membership={membership}
          member={member}
          onBack={() => navigate('/payments')}
          onCancelPending={handleCancelPending}
          onCreateAnother={() => openCreate(selectedPayment.membershipId)}
          onOpenMember={() => member && navigate(`/members/${member.id}`)}
        />
        {isCreating ? <PaymentDialog memberships={membershipsForDialog} members={members} onClose={() => setIsCreating(false)} onSave={handleCreate} onCreated={(payment) => { setIsCreating(false); navigate(`/payments/${payment.id}`) }} /> : null}
      </>
    )
  }

  return (
    <>
      <PaymentDirectory
        payments={payments}
        memberships={memberships}
        members={members}
        onCreate={() => openCreate()}
        onView={(payment) => navigate(`/payments/${payment.id}`)}
      />
      {isCreating ? <PaymentDialog memberships={membershipsForDialog} members={members} onClose={() => setIsCreating(false)} onSave={handleCreate} onCreated={(payment) => { setIsCreating(false); navigate(`/payments/${payment.id}`) }} /> : null}
    </>
  )
}
