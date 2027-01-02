import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  Eye,
  FileText,
  IdCard,
  IndianRupee,
  Search,
  UserRound,
  XCircle,
} from 'lucide-react'
import { useDashboardNavigation } from '@/components/watermelon/capitalio-dashboard/components/capitalio/navigation'
import { useMembers } from '@/pages/members/members-context'
import { formatDate, formatINRFromPaise, getGymToday } from '@/pages/members/types'
import { usePlans } from '@/pages/plans/plans-context'
import { formatPlanDuration, formatPlanPrice } from '@/pages/plans/types'
import { useMemberships } from './memberships-context'
import type { GymMembership, MembershipDisplayStatus } from './types'
import { calculateMembershipEndDate, getMembershipDisplayStatus } from './types'

const inputClass = 'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const selectClass = `${inputClass} pr-9`
const primaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-[0.97] disabled:pointer-events-none disabled:opacity-50'
const secondaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50'
const iconButton = 'inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

const statusStyles: Record<MembershipDisplayStatus, string> = {
  Active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Expiring soon': 'border-amber-200 bg-amber-50 text-amber-700',
  Upcoming: 'border-sky-200 bg-sky-50 text-sky-700',
  'Pending payment': 'border-orange-200 bg-orange-50 text-orange-700',
  Expired: 'border-slate-200 bg-slate-100 text-slate-600',
  Cancelled: 'border-rose-200 bg-rose-50 text-rose-700',
}

function StatusBadge({ status }: { status: MembershipDisplayStatus }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}><span className="mr-1.5 size-1.5 rounded-full bg-current" />{status}</span>
}

function PageHeading({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div className="min-w-0"><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Gym operations</p><h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1><p className="mt-1.5 text-sm text-muted-foreground">{description}</p></div>{children ? <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div> : null}</div>
}

function StatCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof IdCard }) {
  return <article className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span></div></article>
}

function getStatus(membership: GymMembership): MembershipDisplayStatus {
  return getMembershipDisplayStatus(membership, getGymToday())
}

function MembershipDirectory() {
  const { memberships } = useMemberships()
  const { members } = useMembers()
  const { navigate } = useDashboardNavigation()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)
  const pageSize = 8

  const activeCount = memberships.filter((item) => getStatus(item) === 'Active').length
  const expiringCount = memberships.filter((item) => getStatus(item) === 'Expiring soon').length
  const pendingCount = memberships.filter((item) => getStatus(item) === 'Pending payment').length

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const rows = memberships.filter((item) => {
      const member = members.find((candidate) => candidate.id === item.memberId)
      const haystack = `${member?.fullName ?? ''} ${member?.phone ?? ''} ${member?.email ?? ''} ${item.planName}`.toLowerCase()
      const status = getStatus(item)
      return (!normalized || haystack.includes(normalized)) && (statusFilter === 'all' || status === statusFilter)
    })
    return rows.sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt)
      if (sortBy === 'member') {
        const left = members.find((item) => item.id === a.memberId)?.fullName ?? ''
        const right = members.find((item) => item.id === b.memberId)?.fullName ?? ''
        return left.localeCompare(right)
      }
      if (sortBy === 'expiry') return a.endDate.localeCompare(b.endDate)
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [memberships, members, query, statusFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const start = filtered.length ? (currentPage - 1) * pageSize + 1 : 0
  const end = Math.min(currentPage * pageSize, filtered.length)

  return <section className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
    <PageHeading title="Memberships" description="Track member subscriptions, renewal dates, payment state and membership history.">
      <button type="button" className={primaryButton} onClick={() => navigate('/memberships/new')}><IdCard className="size-4" /> Create membership</button>
    </PageHeading>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Total memberships" value={String(memberships.length)} detail="All recorded membership periods" icon={IdCard} />
      <StatCard label="Active" value={String(activeCount)} detail="Paid and within membership dates" icon={BadgeCheck} />
      <StatCard label="Expiring soon" value={String(expiringCount)} detail="Paid memberships ending in 7 days" icon={Clock3} />
      <StatCard label="Pending payment" value={String(pendingCount)} detail="Awaiting payment confirmation" icon={IndianRupee} />
    </div>

    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center xl:justify-between">
        <div><h2 className="font-semibold text-foreground">All memberships</h2><p className="mt-0.5 text-xs text-muted-foreground">Search by member, phone, email or plan name.</p></div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <label className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input className={`${inputClass} pl-9`} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search memberships" aria-label="Search memberships" /></label>
          <label className="relative"><select className={`${selectClass} min-w-44 appearance-none`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} aria-label="Filter membership status"><option value="all">All statuses</option><option value="Active">Active</option><option value="Expiring soon">Expiring soon</option><option value="Upcoming">Upcoming</option><option value="Pending payment">Pending payment</option><option value="Expired">Expired</option><option value="Cancelled">Cancelled</option></select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /></label>
          <label className="relative"><select className={`${selectClass} min-w-40 appearance-none`} value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPage(1) }} aria-label="Sort memberships"><option value="newest">Recently created</option><option value="oldest">Oldest first</option><option value="expiry">Earliest expiry</option><option value="member">Member name</option></select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /></label>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead><tr className="bg-muted/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"><th className="px-5 py-3.5">Member</th><th className="px-4 py-3.5">Plan</th><th className="px-4 py-3.5">Membership period</th><th className="px-4 py-3.5">Price</th><th className="px-4 py-3.5">Status</th><th className="px-4 py-3.5 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-border">
            {visible.map((membership) => {
              const member = members.find((item) => item.id === membership.memberId)
              const status = getStatus(membership)
              return <tr key={membership.id} className="transition-colors hover:bg-muted/30">
                <td className="px-5 py-3.5"><div className="font-semibold text-foreground">{member?.fullName ?? 'Unknown member'}</div><div className="mt-0.5 text-xs text-muted-foreground">{member?.phone ?? membership.memberId}</div></td>
                <td className="px-4 py-3.5"><div className="font-medium text-foreground">{membership.planName}</div><div className="mt-0.5 text-xs text-muted-foreground">{formatPlanDuration(membership.durationValue, membership.durationUnit)}</div></td>
                <td className="px-4 py-3.5"><div className="text-foreground">{formatDate(membership.startDate)} – {formatDate(membership.endDate)}</div><div className="mt-0.5 text-xs text-muted-foreground">Created {formatDate(membership.createdAt)}</div></td>
                <td className="px-4 py-3.5 font-semibold text-foreground">{formatINRFromPaise(membership.pricePaise)}</td>
                <td className="px-4 py-3.5"><StatusBadge status={status} /></td>
                <td className="px-4 py-3.5"><div className="flex justify-end"><button type="button" className={iconButton} title="View membership" aria-label={`View membership for ${member?.fullName ?? 'member'}`} onClick={() => navigate(`/memberships/${membership.id}`)}><Eye className="size-4" /></button></div></td>
              </tr>
            })}
            {visible.length === 0 ? <tr><td colSpan={6} className="px-6 py-16 text-center"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><IdCard className="size-6" /></span><p className="mt-3 font-semibold text-foreground">No memberships found</p><p className="mt-1 text-sm text-muted-foreground">Try another search or adjust your filters.</p><button type="button" className="mt-3 text-sm font-semibold text-primary" onClick={() => { setQuery(''); setStatusFilter('all'); setSortBy('newest'); setPage(1) }}>Clear filters</button></td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">Showing <span className="font-semibold text-foreground">{start}–{end}</span> of <span className="font-semibold text-foreground">{filtered.length}</span> memberships</p><div className="flex items-center gap-2 self-end sm:self-auto"><button type="button" className={iconButton} aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft className="size-4" /></button><span className="min-w-20 text-center text-xs text-muted-foreground">Page {currentPage} of {totalPages}</span><button type="button" className={iconButton} aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}><ArrowRight className="size-4" /></button></div></div>
    </div>
  </section>
}

function StepHeader({ step }: { step: number }) {
  const steps = ['Member', 'Plan', 'Dates', 'Review']
  return <div className="grid grid-cols-4 gap-2">{steps.map((label, index) => <div key={label} className="min-w-0"><div className={`mb-2 h-1.5 rounded-full ${index <= step ? 'bg-primary' : 'bg-muted'}`} /><p className={`truncate text-xs font-medium ${index === step ? 'text-foreground' : 'text-muted-foreground'}`}>{index + 1}. {label}</p></div>)}</div>
}

function MembershipWizard() {
  const { members } = useMembers()
  const { plans } = usePlans()
  const { memberships, createMembership } = useMemberships()
  const { navigate } = useDashboardNavigation()
  const [step, setStep] = useState(0)
  const [memberId, setMemberId] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [isMemberPickerOpen, setIsMemberPickerOpen] = useState(false)
  const [planId, setPlanId] = useState('')
  const [startDate, setStartDate] = useState(getGymToday())
  const [notes, setNotes] = useState('')
  const [overlapAcknowledged, setOverlapAcknowledged] = useState(false)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const eligibleMembers = members.filter((member) => !member.archivedAt)
  const normalizedMemberSearch = memberSearch.trim().toLowerCase()
  const filteredEligibleMembers = useMemo(() => {
    if (!normalizedMemberSearch) return eligibleMembers
    return eligibleMembers.filter((member) =>
      [member.fullName, member.phone, member.email]
        .some((value) => value.toLowerCase().includes(normalizedMemberSearch)),
    )
  }, [eligibleMembers, normalizedMemberSearch])
  const activePlans = plans.filter((plan) => plan.isActive)
  const selectedMember = eligibleMembers.find((member) => member.id === memberId)
  const selectedPlan = activePlans.find((plan) => plan.id === planId)

  function selectMember(id: string) {
    setMemberId(id)
    setMemberSearch('')
    setIsMemberPickerOpen(false)
    setOverlapAcknowledged(false)
  }
  const endDate = selectedPlan && startDate
    ? calculateMembershipEndDate(startDate, selectedPlan.durationValue, selectedPlan.durationUnit)
    : ''
  const overlaps = selectedMember && endDate
    ? memberships.filter((item) => item.memberId === selectedMember.id && item.status !== 'cancelled' && item.startDate <= endDate && item.endDate >= startDate)
    : []

  function nextStep() {
    setError('')
    if (step === 0 && !selectedMember) { setError('Select a member to continue.'); return }
    if (step === 1 && !selectedPlan) { setError('Select an active plan to continue.'); return }
    if (step === 2 && (!startDate || startDate < getGymToday())) { setError('Choose today or a future membership start date.'); return }
    setStep((current) => Math.min(3, current + 1))
  }

  function previousStep() {
    setError('')
    setStep((current) => Math.max(0, current - 1))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!selectedMember || !selectedPlan || !startDate) {
      setError('Complete the member, plan and date selections first.')
      return
    }
    if (overlaps.length && !overlapAcknowledged) {
      setError('Review the overlapping membership and acknowledge it before creating this membership.')
      return
    }
    setIsSaving(true)
    try {
      const created = await createMembership({ memberId, planId, startDate, overlapAcknowledged, notes })
      navigate(`/memberships/${created.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create membership.')
    } finally {
      setIsSaving(false)
    }
  }

  return <section className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
    <PageHeading title="Create membership" description="Assign an active plan to a member and review the membership period."><button type="button" className={secondaryButton} onClick={() => navigate('/memberships')}><ArrowLeft className="size-4" /> Back to memberships</button></PageHeading>
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <StepHeader step={step} />
      <form className="mt-7 space-y-6" onSubmit={handleSubmit}>
        {step === 0 ? <div className="space-y-4"><div><h2 className="text-lg font-semibold text-foreground">Choose a member</h2><p className="mt-1 text-sm text-muted-foreground">Only non-archived members can receive a new membership.</p></div><div className="block">
          <label htmlFor="membership-member-search" className="mb-1.5 block text-sm font-medium text-foreground">Member <span className="text-rose-600">*</span></label>
          <div
            className="relative"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setIsMemberPickerOpen(false)
              }
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="membership-member-search"
                type="search"
                role="combobox"
                aria-label="Search members by name, phone or email"
                aria-autocomplete="list"
                aria-expanded={isMemberPickerOpen}
                aria-controls="membership-member-options"
                autoComplete="off"
                className={`${inputClass} pl-9`}
                placeholder="Search by name, phone or email…"
                value={isMemberPickerOpen ? memberSearch : selectedMember ? `${selectedMember.fullName} · ${selectedMember.phone}` : memberSearch}
                onFocus={() => {
                  setMemberSearch('')
                  setIsMemberPickerOpen(true)
                }}
                onChange={(event) => {
                  setMemberSearch(event.target.value)
                  setIsMemberPickerOpen(true)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setIsMemberPickerOpen(false)
                  if (event.key === 'Enter' && isMemberPickerOpen && filteredEligibleMembers.length > 0) {
                    event.preventDefault()
                    selectMember(filteredEligibleMembers[0].id)
                  }
                }}
                disabled={eligibleMembers.length === 0}
              />
            </div>
            {isMemberPickerOpen && eligibleMembers.length > 0 ? (
              <div
                id="membership-member-options"
                role="listbox"
                aria-label="Eligible members"
                className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg"
              >
                {filteredEligibleMembers.length > 0 ? filteredEligibleMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    role="option"
                    aria-selected={member.id === memberId}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectMember(member.id)}
                    className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-muted/70 ${member.id === memberId ? 'bg-primary/5' : ''}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{member.fullName}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{member.phone || 'No phone number'}{member.email ? ` · ${member.email}` : ''}</span>
                    </span>
                    {member.id === memberId ? <Check className="mt-0.5 size-4 shrink-0 text-primary" /> : null}
                  </button>
                )) : (
                  <p className="px-3 py-4 text-center text-sm text-muted-foreground">No members match “{memberSearch}”.</p>
                )}
              </div>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Search using the member’s name, phone number or email address.</p>
        </div>{selectedMember ? <div className="rounded-xl border border-border bg-muted/30 p-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><UserRound className="size-5" /></span><div><p className="font-semibold text-foreground">{selectedMember.fullName}</p><p className="text-xs text-muted-foreground">{selectedMember.phone} · Joined {formatDate(selectedMember.joinedAt)}</p></div></div></div> : null}{eligibleMembers.length === 0 ? <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">There are no eligible members. Add a member before creating a membership.</p> : null}</div> : null}

        {step === 1 ? <div className="space-y-4"><div><h2 className="text-lg font-semibold text-foreground">Choose a plan</h2><p className="mt-1 text-sm text-muted-foreground">Only active plans are available for new memberships.</p></div>{activePlans.length ? <div className="grid gap-3 sm:grid-cols-2">{activePlans.map((plan) => <button key={plan.id} type="button" onClick={() => { setPlanId(plan.id); setOverlapAcknowledged(false) }} className={`rounded-xl border p-4 text-left transition ${planId === plan.id ? 'border-primary bg-primary/5 ring-2 ring-primary/15' : 'border-border hover:bg-muted/40'}`}><div className="flex items-start justify-between gap-3"><span className="font-semibold text-foreground">{plan.name}</span>{planId === plan.id ? <Check className="size-5 text-primary" /> : null}</div><p className="mt-1 text-xs text-muted-foreground">{formatPlanDuration(plan.durationValue, plan.durationUnit)}</p><p className="mt-4 text-xl font-bold text-foreground">{formatPlanPrice(plan.pricePaise)}</p><p className="mt-1 text-xs text-muted-foreground">{plan.description || 'Gym membership plan'}</p></button>)}</div> : <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">No active plans are available. Create or activate a plan first.</p>}</div> : null}

        {step === 2 ? <div className="space-y-4"><div><h2 className="text-lg font-semibold text-foreground">Set membership dates</h2><p className="mt-1 text-sm text-muted-foreground">The end date is calculated from the selected plan duration and is inclusive.</p></div><div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-sm font-medium text-foreground">Start date <span className="text-rose-600">*</span></span><input className={inputClass} type="date" min={getGymToday()} value={startDate} onChange={(event) => { setStartDate(event.target.value); setOverlapAcknowledged(false) }} /></label><div className="rounded-lg border border-border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Calculated end date</p><p className="mt-1 font-semibold text-foreground">{endDate ? formatDate(endDate) : 'Choose a start date'}</p><p className="mt-1 text-xs text-muted-foreground">{selectedPlan ? formatPlanDuration(selectedPlan.durationValue, selectedPlan.durationUnit) : 'Select a plan first'}</p></div></div><label className="block"><span className="mb-1.5 block text-sm font-medium text-foreground">Internal notes <span className="text-muted-foreground">(optional)</span></span><textarea className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add a note about this membership..." maxLength={1000} /></label>{overlaps.length ? <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"><div className="flex items-start gap-2"><CircleAlert className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Potential date overlap detected</p><p className="mt-1 text-sm">This member already has {overlaps.length} non-cancelled membership record(s) whose dates intersect the selected period.</p><div className="mt-3 space-y-1 text-xs">{overlaps.map((item) => <p key={item.id}>{item.planName}: {formatDate(item.startDate)} – {formatDate(item.endDate)} ({getStatus(item)})</p>)}</div><p className="mt-3 text-xs">You can continue only after reviewing and acknowledging the overlap on the review step.</p></div></div></div> : <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><Check className="mr-2 inline size-4" />No overlapping membership dates detected.</div>}</div> : null}

        {step === 3 ? <div className="space-y-4"><div><h2 className="text-lg font-semibold text-foreground">Review membership</h2><p className="mt-1 text-sm text-muted-foreground">Confirm the details before creating the pending membership.</p></div><div className="rounded-xl border border-border divide-y divide-border"><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Member</span><span className="text-right text-sm font-semibold text-foreground">{selectedMember?.fullName ?? '—'}</span></div><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Plan</span><span className="text-right text-sm font-semibold text-foreground">{selectedPlan?.name ?? '—'}</span></div><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Duration</span><span className="text-right text-sm font-semibold text-foreground">{selectedPlan ? formatPlanDuration(selectedPlan.durationValue, selectedPlan.durationUnit) : '—'}</span></div><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Membership period</span><span className="text-right text-sm font-semibold text-foreground">{formatDate(startDate)} – {endDate ? formatDate(endDate) : '—'}</span></div><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Amount</span><span className="text-right text-lg font-bold text-foreground">{selectedPlan ? formatPlanPrice(selectedPlan.pricePaise) : '—'}</span></div><div className="flex items-center justify-between gap-3 p-4"><span className="text-sm text-muted-foreground">Initial status</span><span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">Pending payment</span></div></div>{overlaps.length ? <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><input className="mt-0.5 size-4 accent-[var(--primary)]" type="checkbox" checked={overlapAcknowledged} onChange={(event) => setOverlapAcknowledged(event.target.checked)} /><span><span className="block text-sm font-semibold">I acknowledge the overlapping membership dates.</span><span className="mt-1 block text-xs">I reviewed the existing membership period(s) and confirm that this new membership should still be created.</span></span></label> : null}<div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Creating a membership does not record or confirm payment. Payment will be handled separately in the Payments module.</div></div> : null}

        {error ? <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</div> : null}
        <div className="flex flex-col-reverse justify-between gap-2 border-t border-border pt-5 sm:flex-row">{step > 0 ? <button type="button" className={secondaryButton} onClick={previousStep}><ArrowLeft className="size-4" /> Back</button> : <button type="button" className={secondaryButton} onClick={() => navigate('/memberships')}>Cancel</button>}{step < 3 ? <button type="button" className={primaryButton} onClick={nextStep}>Continue <ArrowRight className="size-4" /></button> : <button type="submit" className={primaryButton} disabled={isSaving || Boolean(overlaps.length && !overlapAcknowledged)}>{isSaving ? 'Creating membership…' : 'Create pending membership'} {!isSaving ? <Check className="size-4" /> : null}</button>}</div>
      </form>
    </div>
  </section>
}

function MembershipDetails({ membership }: { membership: GymMembership }) {
  const { members } = useMembers()
  const { navigate } = useDashboardNavigation()
  const { cancelMembership } = useMemberships()
  const [cancelError, setCancelError] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)
  const member = members.find((item) => item.id === membership.memberId)
  const status = getStatus(membership)

  async function handleCancel() {
    if (!window.confirm('Cancel this membership? This action will update the membership status.')) return
    const reason = window.prompt('Optional cancellation reason:')
    if (reason === null) return
    setCancelError('')
    setIsCancelling(true)
    try {
      await cancelMembership(membership.id, reason)
    } catch (cause) {
      setCancelError(cause instanceof Error ? cause.message : 'Could not cancel this membership.')
    } finally {
      setIsCancelling(false)
    }
  }

  return <section className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground" onClick={() => navigate('/memberships')}><ArrowLeft className="size-4" /> Back to memberships</button>{membership.status !== 'cancelled' ? <button type="button" className={`${secondaryButton} text-rose-700 hover:bg-rose-50`} onClick={handleCancel} disabled={isCancelling}><XCircle className="size-4" /> {isCancelling ? 'Cancelling…' : 'Cancel membership'}</button> : null}</div>
    {cancelError ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{cancelError}</div> : null}
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Membership details</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{membership.planName}</h1><p className="mt-1 text-sm text-muted-foreground">Membership ID: {membership.id}</p></div><StatusBadge status={status} /></div><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Member</p><p className="mt-1 font-semibold text-foreground">{member?.fullName ?? 'Unknown member'}</p><p className="mt-1 text-xs text-muted-foreground">{member?.phone ?? 'No phone available'}</p></div><div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Plan duration</p><p className="mt-1 font-semibold text-foreground">{formatPlanDuration(membership.durationValue, membership.durationUnit)}</p></div><div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Membership price</p><p className="mt-1 font-semibold text-foreground">{formatINRFromPaise(membership.pricePaise)}</p></div><div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">Payment state</p><p className="mt-1 font-semibold text-foreground">{membership.status.replaceAll('_', ' ')}</p></div></div></div>
    <div className="grid gap-5 lg:grid-cols-2"><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold text-foreground">Membership period</h2><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-lg bg-muted/40 p-3"><CalendarDays className="size-4 text-muted-foreground" /><p className="mt-2 text-xs text-muted-foreground">Start date</p><p className="mt-1 text-sm font-semibold text-foreground">{formatDate(membership.startDate)}</p></div><div className="rounded-lg bg-muted/40 p-3"><CalendarDays className="size-4 text-muted-foreground" /><p className="mt-2 text-xs text-muted-foreground">End date</p><p className="mt-1 text-sm font-semibold text-foreground">{formatDate(membership.endDate)}</p></div></div><div className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><Clock3 className="mt-0.5 size-4 shrink-0" />Dates are stored as calendar dates in the gym's Asia/Kolkata timezone.</div></section><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold text-foreground">Record information</h2><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Created</dt><dd className="text-right font-medium text-foreground">{formatDate(membership.createdAt)}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Payment confirmed</dt><dd className="text-right font-medium text-foreground">{membership.paidAt ? formatDate(membership.paidAt) : 'Not paid'}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Overlap acknowledged</dt><dd className="text-right font-medium text-foreground">{membership.overlapAcknowledged ? 'Yes' : 'No'}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Cancellation date</dt><dd className="text-right font-medium text-foreground">{membership.cancelledAt ? formatDate(membership.cancelledAt) : '—'}</dd></div></dl></section></div>
    <section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold text-foreground">Notes</h2><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{membership.notes || 'No notes recorded for this membership.'}</p>{membership.cancellationReason ? <div className="mt-4 rounded-lg bg-rose-50 p-3"><p className="text-xs font-semibold text-rose-700">Cancellation reason</p><p className="mt-1 text-sm text-rose-800">{membership.cancellationReason}</p></div> : null}</section>
    {membership.status === 'pending_payment' ? <div className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-orange-900"><CircleAlert className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Payment is pending</p><p className="mt-1 text-sm">This membership is not active until a successful payment is recorded. Payment handling will be available in the Payments module.</p></div></div> : null}
    <div className="flex flex-wrap gap-2"><button type="button" className={secondaryButton} onClick={() => member && navigate(`/members/${member.id}`)} disabled={!member}><UserRound className="size-4" /> View member profile</button><button type="button" className={secondaryButton} onClick={() => navigate('/payments')}><IndianRupee className="size-4" /> Go to payments</button></div>
  </section>
}

function NotFoundMembership() {
  const { navigate } = useDashboardNavigation()
  return <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center p-8 text-center"><span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><FileText className="size-7" /></span><h1 className="mt-4 text-xl font-bold text-foreground">Membership not found</h1><p className="mt-2 text-sm text-muted-foreground">This membership may not exist in the current demonstration data.</p><button type="button" className={`${primaryButton} mt-5`} onClick={() => navigate('/memberships')}>Back to memberships</button></div>
}

export function MembershipsPage() {
  const { pathname } = useDashboardNavigation()
  const {
    memberships,
    isLoading: membershipsLoading,
    loadError: membershipsError,
    refreshMemberships,
  } = useMemberships()
  const {
    isLoading: membersLoading,
    loadError: membersError,
    refreshMembers,
  } = useMembers()
  const {
    isLoading: plansLoading,
    loadError: plansError,
    refreshPlans,
  } = usePlans()

  const segments = pathname.split('/').filter(Boolean)
  const id = segments[1] ?? ''
  const isCreate = id === 'new'
  const selected = memberships.find((item) => item.id === id)
  const loading = membershipsLoading || membersLoading || plansLoading
  const loadError = membershipsError || membersError || plansError

  if (loading) {
    return <section className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center p-8 text-center text-sm text-muted-foreground">Loading memberships and related records…</section>
  }

  if (loadError) {
    return <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-3 p-8 text-center"><h1 className="text-lg font-semibold text-foreground">Unable to load membership data</h1><p role="alert" className="text-sm text-rose-700">{loadError}</p><button type="button" className={primaryButton} onClick={() => { void Promise.all([refreshMemberships(), refreshMembers(), refreshPlans()]).catch(() => undefined) }}>Retry</button></section>
  }

  if (isCreate) return <MembershipWizard />
  if (id) return selected ? <MembershipDetails membership={selected} /> : <NotFoundMembership />
  return <MembershipDirectory />
}
