import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useDashboardNavigation } from '@/components/watermelon/capitalio-dashboard/components/capitalio/navigation'
import { useMembers } from './members-context'
import {
  formatDate,
  formatGoal,
  formatINRFromPaise,
  getGymToday,
  getInitials,
  getMembershipDisplayStatus,
  workoutGoalLabels,
  type Gender,
  type Member,
  type MemberFormValues,
  type MembershipDisplayStatus,
  type WorkoutGoal,
} from './types'

const inputClass = 'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const selectClass = `${inputClass} pr-9`
const textareaClass = 'min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'
const primaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-[0.97] disabled:pointer-events-none disabled:opacity-50'
const secondaryButton = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition hover:bg-muted'
const iconButton = 'inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground'

const statusStyles: Record<MembershipDisplayStatus | 'No membership', string> = {
  Active: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Expiring soon': 'border-amber-200 bg-amber-50 text-amber-700',
  Upcoming: 'border-sky-200 bg-sky-50 text-sky-700',
  'Pending payment': 'border-orange-200 bg-orange-50 text-orange-700',
  Expired: 'border-slate-200 bg-slate-100 text-slate-600',
  Cancelled: 'border-rose-200 bg-rose-50 text-rose-700',
  Archived: 'border-slate-200 bg-slate-100 text-slate-600',
  'No membership': 'border-border bg-muted text-muted-foreground',
}

function StatusBadge({ status }: { status: MembershipDisplayStatus | 'No membership' }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}>
      <span className="mr-1.5 size-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}

function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      </div>
      {children ? <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  )
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string
  value: string | number
  detail: string
  icon: LucideIcon
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Icon className="size-5" />
        </span>
      </div>
    </div>
  )
}

function MemberAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const dimensions = size === 'lg' ? 'size-14 text-base' : size === 'sm' ? 'size-8 text-[10px]' : 'size-10 text-xs'
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl bg-primary/15 font-semibold text-primary ${dimensions}`}>
      {getInitials(name)}
    </span>
  )
}

function MembersDirectory({
  members,
  onAdd,
  onView,
  onEdit,
  onArchive,
}: {
  members: Member[]
  onAdd: () => void
  onView: (member: Member) => void
  onEdit: (member: Member) => void
  onArchive: (member: Member) => void
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [goalFilter, setGoalFilter] = useState('all')
  const [sortBy, setSortBy] = useState('recent')
  const [page, setPage] = useState(1)
  const pageSize = 8

  const nonArchived = members.filter((member) => !member.archivedAt)
  const activeCount = nonArchived.filter((member) => getMembershipDisplayStatus(member) === 'Active').length
  const expiringCount = nonArchived.filter((member) => getMembershipDisplayStatus(member) === 'Expiring soon').length
  const archivedCount = members.filter((member) => Boolean(member.archivedAt)).length

  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = members.filter((member) => {
      const status = getMembershipDisplayStatus(member)
      const matchesQuery = !normalizedQuery || [member.fullName, member.phone, member.email].some((value) => value.toLowerCase().includes(normalizedQuery))
      const matchesStatus = statusFilter === 'all'
        ? !member.archivedAt
        : statusFilter === 'archived'
          ? Boolean(member.archivedAt)
          : !member.archivedAt && status === statusFilter
      const matchesGoal = goalFilter === 'all' || member.goals.includes(goalFilter as WorkoutGoal)
      return matchesQuery && matchesStatus && matchesGoal
    })

    return filtered.sort((a, b) => {
      if (sortBy === 'name') return a.fullName.localeCompare(b.fullName)
      if (sortBy === 'oldest') return a.joinedAt.localeCompare(b.joinedAt)
      return b.joinedAt.localeCompare(a.joinedAt)
    })
  }, [members, query, statusFilter, goalFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visibleMembers = filteredMembers.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const rangeStart = filteredMembers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const rangeEnd = Math.min(currentPage * pageSize, filteredMembers.length)

  function clearFilters() {
    setQuery('')
    setStatusFilter('all')
    setGoalFilter('all')
    setSortBy('recent')
    setPage(1)
  }

  return (
    <section className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
      <PageHeading eyebrow="Gym operations" title="Members" description="Manage member profiles, fitness goals and membership status.">
        <button className={primaryButton} onClick={onAdd} type="button"><UserPlus className="size-4" /> Add member</button>
      </PageHeading>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total members" value={nonArchived.length} detail="Non-archived profiles" icon={Users} />
        <StatCard label="Active memberships" value={activeCount} detail="Paid and within membership dates" icon={BadgeCheck} />
        <StatCard label="Expiring soon" value={expiringCount} detail="Memberships ending within 7 days" icon={Clock3} />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All members</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Search and filter your gym's member directory.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <label className="relative min-w-0 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input className={`${inputClass} pl-9`} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name, phone or email" aria-label="Search members" />
            </label>
            <label className="relative">
              <select className={`${selectClass} min-w-40 appearance-none`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} aria-label="Filter by membership status">
                <option value="all">All statuses</option>
                <option value="Active">Active</option>
                <option value="Expiring soon">Expiring soon</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Pending payment">Pending payment</option>
                <option value="Expired">Expired</option>
                <option value="Cancelled">Cancelled</option>
                <option value="archived">Archived</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <label className="relative">
              <select className={`${selectClass} min-w-40 appearance-none`} value={goalFilter} onChange={(event) => { setGoalFilter(event.target.value); setPage(1) }} aria-label="Filter by workout goal">
                <option value="all">All workout goals</option>
                {Object.entries(workoutGoalLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <label className="relative">
              <select className={`${selectClass} min-w-36 appearance-none`} value={sortBy} onChange={(event) => { setSortBy(event.target.value); setPage(1) }} aria-label="Sort members">
                <option value="recent">Recently joined</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name A–Z</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </label>
          </div>
        </div>

        {statusFilter === 'archived' ? <div className="border-b border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">Showing archived records. Restore a member from their profile when needed. {archivedCount} archived in total.</div> : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left">
            <thead>
              <tr className="bg-muted/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-3.5">Member</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5">Workout goal</th>
                <th className="px-4 py-3.5">Membership</th>
                <th className="px-4 py-3.5">Expiry date</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleMembers.map((member) => {
                const status = getMembershipDisplayStatus(member)
                return (
                  <tr key={member.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-5 py-3.5">
                      <button type="button" className="group flex items-center gap-3 text-left" onClick={() => onView(member)}>
                        <MemberAvatar name={member.fullName} />
                        <span className="min-w-0">
                          <span className="block max-w-48 truncate text-sm font-semibold text-foreground group-hover:text-primary">{member.fullName}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">Joined {formatDate(member.joinedAt)}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-sm text-foreground">{member.phone}</div>
                      <div className="mt-0.5 max-w-44 truncate text-xs text-muted-foreground">{member.email || 'No email'}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex max-w-44 flex-wrap gap-1">
                        {member.goals.length ? member.goals.slice(0, 2).map((goal) => <span key={goal} className="rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">{formatGoal(goal)}</span>) : <span className="text-xs text-muted-foreground">Not specified</span>}
                        {member.goals.length > 2 ? <span className="rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">+{member.goals.length - 2}</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-sm text-foreground">{member.membership?.planName ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-muted-foreground">{member.membership?.endDate ? formatDate(member.membership.endDate) : '—'}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={status} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className={iconButton} title="View member" aria-label={`View ${member.fullName}`} onClick={() => onView(member)}><Eye className="size-4" /></button>
                        {!member.archivedAt ? <button type="button" className={iconButton} title="Edit member" aria-label={`Edit ${member.fullName}`} onClick={() => onEdit(member)}><Pencil className="size-4" /></button> : null}
                        {!member.archivedAt ? <button type="button" className={`${iconButton} hover:border-rose-200 hover:text-rose-600`} title="Archive member" aria-label={`Archive ${member.fullName}`} onClick={() => onArchive(member)}><Archive className="size-4" /></button> : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {visibleMembers.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-16 text-center">
                  <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Users className="size-6" /></span>
                  <p className="mt-3 font-semibold text-foreground">No members found</p>
                  <p className="mt-1 text-sm text-muted-foreground">Try another search or adjust your filters.</p>
                  <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-primary">Clear filters</button>
                </td></tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Showing <span className="font-semibold text-foreground">{rangeStart}–{rangeEnd}</span> of <span className="font-semibold text-foreground">{filteredMembers.length}</span> members</p>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button type="button" className={iconButton} aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ArrowLeft className="size-4" /></button>
            <span className="min-w-20 text-center text-xs text-muted-foreground">Page {currentPage} of {totalPages}</span>
            <button type="button" className={iconButton} aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}><ArrowRight className="size-4" /></button>
          </div>
        </div>
      </div>
    </section>
  )
}

function emptyFormValues(): MemberFormValues {
  return {
    fullName: '', phone: '', email: '', dateOfBirth: '', gender: '', heightCm: '', weightKg: '', goals: [],
    address: '', emergencyContactName: '', emergencyContactPhone: '', emergencyContactRelation: '',
    healthNotes: '', healthConsent: false, whatsappOptIn: false,
  }
}

function memberToFormValues(member: Member): MemberFormValues {
  return {
    fullName: member.fullName, phone: member.phone.replace(/^\+91/, ''), email: member.email,
    dateOfBirth: member.dateOfBirth, gender: member.gender, heightCm: member.heightCm?.toString() ?? '',
    weightKg: member.weightKg?.toString() ?? '', goals: [...member.goals], address: member.address,
    emergencyContactName: member.emergencyContactName, emergencyContactPhone: member.emergencyContactPhone.replace(/^\+91/, ''),
    emergencyContactRelation: member.emergencyContactRelation, healthNotes: member.healthNotes,
    healthConsent: Boolean(member.healthConsentAt), whatsappOptIn: member.whatsappOptIn,
  }
}

function Field({
  label,
  children,
  hint,
  required = false,
}: {
  label: string
  children: ReactNode
  hint?: string
  required?: boolean
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-foreground">{label}{required ? <span className="ml-1 text-rose-600">*</span> : null}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  )
}

function SectionCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <div className="mb-5 border-b border-border pb-4">
        <h2 className="font-semibold text-foreground">{title}</h2>
        {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

function MemberFormPage({
  member,
  onSave,
  onCancel,
}: {
  member?: Member
  onSave: (values: MemberFormValues) => void
  onCancel: () => void
}) {
  const [values, setValues] = useState<MemberFormValues>(() => member ? memberToFormValues(member) : emptyFormValues())
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function update<K extends keyof MemberFormValues>(key: K, value: MemberFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function toggleGoal(goal: WorkoutGoal) {
    setValues((current) => ({
      ...current,
      goals: current.goals.includes(goal) ? current.goals.filter((item) => item !== goal) : [...current.goals, goal],
    }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const digits = values.phone.replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Enter a valid 10-digit Indian mobile number.')
      return
    }
    const emergencyDigits = values.emergencyContactPhone.replace(/\D/g, '')
    if (values.emergencyContactPhone && !/^[6-9]\d{9}$/.test(emergencyDigits)) {
      setError('Enter a valid 10-digit emergency contact number.')
      return
    }
    if (values.healthNotes.trim() && !values.healthConsent) {
      setError('Please record consent before saving health notes, or remove the notes.')
      return
    }
    if (values.goals.length === 0) {
      setError('Select at least one workout goal.')
      return
    }
    setSaving(true)
    onSave({ ...values, phone: `+91${digits}`, emergencyContactPhone: emergencyDigits ? `+91${emergencyDigits}` : '' })
  }

  return (
    <section className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
      <PageHeading eyebrow="Members" title={member ? 'Edit member' : 'Add a member'} description={member ? 'Update this member’s information and preferences.' : 'Create a member profile for your gym.'}>
        <button type="button" className={secondaryButton} onClick={onCancel}><ArrowLeft className="size-4" /> Back to members</button>
      </PageHeading>

      <form className="space-y-5" onSubmit={handleSubmit}>
        <SectionCard title="Personal information" description="Basic details used to identify and contact the member.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required><input className={inputClass} value={values.fullName} onChange={(event) => update('fullName', event.target.value)} placeholder="Enter full name" required maxLength={120} /></Field>
            <Field label="Mobile number" required hint="10-digit Indian mobile number; +91 is added automatically."><div className="flex"><span className="inline-flex h-11 items-center rounded-l-lg border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+91</span><input className={`${inputClass} rounded-l-none`} value={values.phone} onChange={(event) => update('phone', event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" inputMode="numeric" required /></div></Field>
            <Field label="Email address"><input className={inputClass} type="email" value={values.email} onChange={(event) => update('email', event.target.value)} placeholder="name@example.com" maxLength={254} /></Field>
            <Field label="Date of birth"><input className={inputClass} type="date" value={values.dateOfBirth} onChange={(event) => update('dateOfBirth', event.target.value)} max={getGymToday()} /></Field>
            <Field label="Gender"><select className={selectClass} value={values.gender} onChange={(event) => update('gender', event.target.value as Gender | '')}><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></Field>
            <Field label="Address"><input className={inputClass} value={values.address} onChange={(event) => update('address', event.target.value)} placeholder="Area, city" maxLength={500} /></Field>
          </div>
        </SectionCard>

        <SectionCard title="Fitness information" description="Optional physical measurements and one or more workout goals.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Height (cm)" hint="Allowed range: 50–250 cm"><input className={inputClass} type="number" min="50" max="250" step="0.1" value={values.heightCm} onChange={(event) => update('heightCm', event.target.value)} placeholder="e.g. 172" /></Field>
            <Field label="Weight (kg)" hint="Allowed range: 20–300 kg"><input className={inputClass} type="number" min="20" max="300" step="0.1" value={values.weightKg} onChange={(event) => update('weightKg', event.target.value)} placeholder="e.g. 72" /></Field>
          </div>
          <div className="mt-5">
            <p className="mb-2 text-sm font-medium text-foreground">Workout goals <span className="text-rose-600">*</span></p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(workoutGoalLabels) as WorkoutGoal[]).map((goal) => {
                const selected = values.goals.includes(goal)
                return <button key={goal} type="button" onClick={() => toggleGoal(goal)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${selected ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}>{selected ? <Check className="size-3.5 text-primary" /> : <Plus className="size-3.5" />}{workoutGoalLabels[goal]}</button>
              })}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Emergency contact" description="A person the gym can contact in an emergency.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact name"><input className={inputClass} value={values.emergencyContactName} onChange={(event) => update('emergencyContactName', event.target.value)} placeholder="Emergency contact name" maxLength={120} /></Field>
            <Field label="Contact number"><div className="flex"><span className="inline-flex h-11 items-center rounded-l-lg border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+91</span><input className={`${inputClass} rounded-l-none`} value={values.emergencyContactPhone} onChange={(event) => update('emergencyContactPhone', event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" inputMode="numeric" /></div></Field>
            <Field label="Relationship"><input className={inputClass} value={values.emergencyContactRelation} onChange={(event) => update('emergencyContactRelation', event.target.value)} placeholder="e.g. Parent, spouse, friend" maxLength={80} /></Field>
          </div>
        </SectionCard>

        <SectionCard title="Communication and consent" description="Record communication preferences and handle sensitive health information carefully.">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={values.whatsappOptIn} onChange={(event) => update('whatsappOptIn', event.target.checked)} />
            <span><span className="block text-sm font-medium text-foreground">WhatsApp communication consent</span><span className="mt-0.5 block text-xs text-muted-foreground">The member agrees to receive membership-related WhatsApp messages.</span></span>
          </label>
          <div className="mt-4">
            <Field label="Health notes" hint="Optional. Only record health information when the member has provided explicit consent."><textarea className={textareaClass} value={values.healthNotes} onChange={(event) => update('healthNotes', event.target.value)} placeholder="Add consented health notes only..." maxLength={2000} /></Field>
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg bg-muted/50 p-3">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={values.healthConsent} onChange={(event) => update('healthConsent', event.target.checked)} />
            <span><span className="block text-sm font-medium text-foreground">Health information consent recorded</span><span className="mt-0.5 block text-xs text-muted-foreground">Confirm that the member has explicitly consented to storing the health notes above.</span></span>
          </label>
        </SectionCard>

        {error ? <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</div> : null}
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button type="button" className={secondaryButton} onClick={onCancel}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={saving}><Check className="size-4" />{member ? 'Save changes' : 'Create member'}</button>
        </div>
      </form>
    </section>
  )
}

function InfoTile({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Phone }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{Icon ? <Icon className="size-3.5" /> : null}{label}</div>
      <p className="mt-2 break-words text-sm font-semibold text-foreground">{value || '—'}</p>
    </div>
  )
}

function MemberProfilePage({
  member,
  onEdit,
  onArchive,
}: {
  member: Member
  onEdit: () => void
  onArchive: () => void
}) {
  const [tab, setTab] = useState<'overview' | 'memberships' | 'payments' | 'details'>('overview')
  const status = getMembershipDisplayStatus(member)
  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'memberships', label: 'Memberships' },
    { id: 'payments', label: 'Payments' },
    { id: 'details', label: 'Personal details' },
  ] as const

  return (
    <section className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 p-4 pb-10 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground" onClick={() => window.history.back()}><ArrowLeft className="size-4" /> Back</button>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} onClick={onEdit} disabled={Boolean(member.archivedAt)}><Pencil className="size-4" /> Edit member</button>
          <button type="button" className={`${secondaryButton} ${member.archivedAt ? 'text-emerald-700' : 'text-rose-700'}`} onClick={onArchive}><Archive className="size-4" /> {member.archivedAt ? 'Restore member' : 'Archive member'}</button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <MemberAvatar name={member.fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold tracking-tight text-foreground">{member.fullName}</h1><StatusBadge status={status} /></div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" />{member.phone}</span>{member.email ? <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{member.email}</span> : null}</div>
            <p className="mt-1 text-xs text-muted-foreground">Member since {formatDate(member.joinedAt)}</p>
          </div>
          <div className="rounded-lg bg-muted/60 px-4 py-3 sm:min-w-40"><p className="text-xs text-muted-foreground">Current plan</p><p className="mt-1 font-semibold text-foreground">{member.membership?.planName ?? 'No plan assigned'}</p></div>
        </div>
      </div>

      <div className="border-b border-border">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${tab === item.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>{item.label}</button>)}
        </div>
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <div className="space-y-5">
            <SectionCard title="Member snapshot" description="Basic profile and fitness information.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoTile label="Height" value={member.heightCm ? `${member.heightCm} cm` : '—'} />
                <InfoTile label="Weight" value={member.weightKg ? `${member.weightKg} kg` : '—'} />
                <InfoTile label="Date of birth" value={formatDate(member.dateOfBirth)} icon={CalendarDays} />
                <InfoTile label="Gender" value={member.gender ? member.gender.replaceAll('_', ' ') : '—'} />
                <InfoTile label="Phone" value={member.phone} icon={Phone} />
                <InfoTile label="WhatsApp consent" value={member.whatsappOptIn ? 'Opted in' : 'Not opted in'} icon={ShieldCheck} />
              </div>
            </SectionCard>
            <SectionCard title="Workout goals" description="Goals selected for this member.">
              <div className="flex flex-wrap gap-2">{member.goals.length ? member.goals.map((goal) => <span key={goal} className="rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-foreground">{formatGoal(goal)}</span>) : <p className="text-sm text-muted-foreground">No workout goals recorded.</p>}</div>
            </SectionCard>
          </div>
          <div className="space-y-5">
            <SectionCard title="Membership status">
              {member.membership ? <div className="space-y-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-foreground">{member.membership.planName}</p><p className="mt-1 text-sm text-muted-foreground">{member.membership.durationLabel}</p></div><StatusBadge status={status} /></div><div className="grid grid-cols-2 gap-3"><InfoTile label="Start date" value={formatDate(member.membership.startDate)} /><InfoTile label="End date" value={formatDate(member.membership.endDate)} /></div><div className="border-t border-border pt-3"><p className="text-xs text-muted-foreground">Plan price</p><p className="mt-1 text-xl font-bold text-foreground">{formatINRFromPaise(member.membership.pricePaise)}</p></div></div> : <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">This member doesn't have a membership assigned yet.</div>}
            </SectionCard>
            <SectionCard title="Emergency contact">
              <p className="font-semibold text-foreground">{member.emergencyContactName || 'Not provided'}</p>
              <p className="mt-1 text-sm text-muted-foreground">{member.emergencyContactPhone || 'No phone number'}{member.emergencyContactRelation ? ` · ${member.emergencyContactRelation}` : ''}</p>
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === 'memberships' ? (
        <SectionCard title="Membership history" description="Membership records associated with this member.">
          {member.membership ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Start date</th><th className="px-4 py-3">End date</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th></tr></thead><tbody><tr className="border-t border-border"><td className="px-4 py-4 font-medium text-foreground">{member.membership.planName}</td><td className="px-4 py-4">{member.membership.durationLabel}</td><td className="px-4 py-4">{formatDate(member.membership.startDate)}</td><td className="px-4 py-4">{formatDate(member.membership.endDate)}</td><td className="px-4 py-4">{formatINRFromPaise(member.membership.pricePaise)}</td><td className="px-4 py-4"><StatusBadge status={status} /></td></tr></tbody></table></div> : <p className="py-8 text-center text-sm text-muted-foreground">No membership records available for this member.</p>}
        </SectionCard>
      ) : null}

      {tab === 'payments' ? (
        <SectionCard title="Payment history" description="Payments associated with this member's current demonstration record.">
          {member.payments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-border">{member.payments.map((payment) => <tr key={payment.id}><td className="px-4 py-4 font-medium text-foreground">{payment.reference ?? payment.id}</td><td className="px-4 py-4">{formatDate(payment.paidAt)}</td><td className="px-4 py-4 capitalize">{payment.method.replaceAll('_', ' ')}</td><td className="px-4 py-4 font-semibold text-foreground">{formatINRFromPaise(payment.amountPaise)}</td><td className="px-4 py-4"><span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize text-muted-foreground">{payment.status}</span></td></tr>)}</tbody></table></div> : <p className="py-8 text-center text-sm text-muted-foreground">No payment records available for this member.</p>}
        </SectionCard>
      ) : null}

      {tab === 'details' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard title="Personal details"><div className="grid gap-3 sm:grid-cols-2"><InfoTile label="Full name" value={member.fullName} /><InfoTile label="Phone" value={member.phone} /><InfoTile label="Email" value={member.email} /><InfoTile label="Date of birth" value={formatDate(member.dateOfBirth)} /><InfoTile label="Gender" value={member.gender ? member.gender.replaceAll('_', ' ') : '—'} /><InfoTile label="Address" value={member.address} icon={MapPin} /></div></SectionCard>
          <div className="space-y-5"><SectionCard title="Emergency contact"><div className="space-y-3"><InfoTile label="Name" value={member.emergencyContactName} /><InfoTile label="Phone" value={member.emergencyContactPhone} /><InfoTile label="Relationship" value={member.emergencyContactRelation} /></div></SectionCard><SectionCard title="Consent and health notes"><div className="space-y-3"><InfoTile label="WhatsApp communication" value={member.whatsappOptIn ? 'Opted in' : 'Not opted in'} /><InfoTile label="Health consent" value={member.healthConsentAt ? `Recorded ${formatDate(member.healthConsentAt)}` : 'Not recorded'} />{member.healthNotes && member.healthConsentAt ? <div className="rounded-lg bg-muted/50 p-3 text-sm text-foreground">{member.healthNotes}</div> : <p className="text-xs text-muted-foreground">No consented health notes recorded.</p>}</div></SectionCard></div>
        </div>
      ) : null}
    </section>
  )
}

function NotFoundMember({ onBack }: { onBack: () => void }) {
  return <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center p-8 text-center"><span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Users className="size-7" /></span><h1 className="mt-4 text-xl font-bold text-foreground">Member not found</h1><p className="mt-2 text-sm text-muted-foreground">This member may have been removed from the local demonstration data.</p><button type="button" onClick={onBack} className={`${primaryButton} mt-5`}>Back to members</button></div>
}

export function MembersPage() {
  const { pathname, navigate } = useDashboardNavigation()
  const { members, setMembers } = useMembers()
  const segments = pathname.split('/').filter(Boolean)
  const memberId = segments[1] ?? ''
  const isCreate = memberId === 'new'
  const isEdit = segments[2] === 'edit'
  const selectedMember = members.find((member) => member.id === memberId)

  function handleCreate(values: MemberFormValues) {
    const member: Member = {
      id: `mem-${crypto.randomUUID()}`,
      fullName: values.fullName.trim(),
      phone: values.phone,
      email: values.email.trim(),
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      heightCm: values.heightCm ? Number(values.heightCm) : null,
      weightKg: values.weightKg ? Number(values.weightKg) : null,
      goals: values.goals,
      address: values.address.trim(),
      emergencyContactName: values.emergencyContactName.trim(),
      emergencyContactPhone: values.emergencyContactPhone,
      emergencyContactRelation: values.emergencyContactRelation.trim(),
      photoPath: null,
      healthNotes: values.healthConsent ? values.healthNotes.trim() : '',
      healthConsentAt: values.healthConsent && values.healthNotes.trim() ? new Date().toISOString() : null,
      whatsappOptIn: values.whatsappOptIn,
      whatsappOptInAt: values.whatsappOptIn ? new Date().toISOString() : null,
      archivedAt: null,
      joinedAt: getGymToday(),
      membership: null,
      payments: [],
    }
    setMembers((current) => [member, ...current])
    navigate(`/members/${member.id}`)
  }

  function handleUpdate(values: MemberFormValues) {
    if (!selectedMember) return
    setMembers((current) => current.map((member) => member.id !== selectedMember.id ? member : {
      ...member,
      fullName: values.fullName.trim(), phone: values.phone, email: values.email.trim(),
      dateOfBirth: values.dateOfBirth, gender: values.gender,
      heightCm: values.heightCm ? Number(values.heightCm) : null,
      weightKg: values.weightKg ? Number(values.weightKg) : null,
      goals: values.goals, address: values.address.trim(),
      emergencyContactName: values.emergencyContactName.trim(),
      emergencyContactPhone: values.emergencyContactPhone,
      emergencyContactRelation: values.emergencyContactRelation.trim(),
      healthNotes: values.healthConsent ? values.healthNotes.trim() : '',
      healthConsentAt: values.healthConsent && values.healthNotes.trim() ? member.healthConsentAt ?? new Date().toISOString() : null,
      whatsappOptIn: values.whatsappOptIn,
      whatsappOptInAt: values.whatsappOptIn ? member.whatsappOptInAt ?? new Date().toISOString() : null,
    }))
    navigate(`/members/${selectedMember.id}`)
  }

  function toggleArchive(member: Member) {
    const nextArchivedAt = member.archivedAt ? null : new Date().toISOString()
    const verb = member.archivedAt ? 'restore' : 'archive'
    if (!window.confirm(`Are you sure you want to ${verb} ${member.fullName}?`)) return
    setMembers((current) => current.map((item) => item.id === member.id ? { ...item, archivedAt: nextArchivedAt } : item))
    if (!member.archivedAt) navigate('/members')
  }

  if (isCreate) {
    return <MemberFormPage onSave={handleCreate} onCancel={() => navigate('/members')} />
  }

  if (memberId) {
    if (!selectedMember) return <NotFoundMember onBack={() => navigate('/members')} />
    if (isEdit) return <MemberFormPage member={selectedMember} onSave={handleUpdate} onCancel={() => navigate(`/members/${selectedMember.id}`)} />
    return <MemberProfilePage member={selectedMember} onEdit={() => navigate(`/members/${selectedMember.id}/edit`)} onArchive={() => toggleArchive(selectedMember)} />
  }

  return (
    <MembersDirectory
      members={members}
      onAdd={() => navigate('/members/new')}
      onView={(member) => navigate(`/members/${member.id}`)}
      onEdit={(member) => navigate(`/members/${member.id}/edit`)}
      onArchive={toggleArchive}
    />
  )
}
