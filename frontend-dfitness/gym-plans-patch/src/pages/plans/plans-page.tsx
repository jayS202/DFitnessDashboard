import { useMemo, useState, type FormEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  Edit3,
  Plus,
  Search,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react'
import { usePlans } from './plans-context'
import {
  formatPlanDuration,
  formatPlanPrice,
  type GymPlan,
  type GymPlanInput,
  type PlanDurationUnit,
} from './types'

type StatusFilter = 'all' | 'active' | 'inactive'
type SortOption = 'newest' | 'name' | 'price-low' | 'price-high'

type PlanFormValues = {
  name: string
  description: string
  durationValue: string
  durationUnit: PlanDurationUnit
  priceRupees: string
  isActive: boolean
}

const emptyForm: PlanFormValues = {
  name: '',
  description: '',
  durationValue: '1',
  durationUnit: 'month',
  priceRupees: '',
  isActive: true,
}

const fieldClass =
  'mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

function toFormValues(plan?: GymPlan): PlanFormValues {
  if (!plan) return emptyForm
  return {
    name: plan.name,
    description: plan.description ?? '',
    durationValue: String(plan.durationValue),
    durationUnit: plan.durationUnit,
    priceRupees: (plan.pricePaise / 100).toFixed(2).replace(/\.00$/, ''),
    isActive: plan.isActive,
  }
}

function PlanFormDialog({
  plan,
  plans,
  onClose,
  onSave,
}: {
  plan?: GymPlan
  plans: GymPlan[]
  onClose: () => void
  onSave: (input: GymPlanInput) => void
}) {
  const [values, setValues] = useState<PlanFormValues>(() => toFormValues(plan))
  const [errors, setErrors] = useState<Record<string, string>>({})

  function update<K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const name = values.name.trim()
    const durationValue = Number(values.durationValue)
    const priceRupees = Number(values.priceRupees)
    const pricePaise = Math.round(priceRupees * 100)

    if (!name) nextErrors.name = 'Enter a plan name.'
    else if (plans.some((item) => item.id !== plan?.id && item.name.trim().toLowerCase() === name.toLowerCase())) {
      nextErrors.name = 'A plan with this name already exists.'
    }
    if (!Number.isInteger(durationValue) || durationValue <= 0) {
      nextErrors.durationValue = 'Duration must be a whole number greater than zero.'
    }
    if (!Number.isFinite(priceRupees) || pricePaise <= 0) {
      nextErrors.priceRupees = 'Enter a price greater than ₹0.'
    }
    if (pricePaise > Number.MAX_SAFE_INTEGER) {
      nextErrors.priceRupees = 'The entered price is too large.'
    }

    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) return

    onSave({
      name,
      description: values.description.trim() || null,
      durationValue,
      durationUnit: values.durationUnit,
      pricePaise,
      isActive: values.isActive,
    })
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="plan-dialog-title"
        aria-modal="true"
        className="max-h-[min(92vh,780px)] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 id="plan-dialog-title" className="text-lg font-semibold text-foreground">
              {plan ? 'Edit plan' : 'Create a plan'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Set the package name, duration and price offered by your gym.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close dialog">
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-5 py-5 sm:px-6">
          <div>
            <label htmlFor="plan-name" className="text-sm font-medium text-foreground">Plan name <span className="text-red-600">*</span></label>
            <input id="plan-name" autoFocus className={fieldClass} value={values.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Monthly Fitness" maxLength={80} />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="plan-description" className="text-sm font-medium text-foreground">Description <span className="text-muted-foreground">(optional)</span></label>
            <textarea id="plan-description" className={`${fieldClass} min-h-24 resize-y`} value={values.description} onChange={(event) => update('description', event.target.value)} placeholder="Briefly describe what this plan includes." maxLength={500} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="plan-duration" className="text-sm font-medium text-foreground">Duration <span className="text-red-600">*</span></label>
              <input id="plan-duration" type="number" min="1" step="1" className={fieldClass} value={values.durationValue} onChange={(event) => update('durationValue', event.target.value)} />
              {errors.durationValue && <p className="mt-1 text-xs text-red-600">{errors.durationValue}</p>}
            </div>
            <div>
              <label htmlFor="plan-duration-unit" className="text-sm font-medium text-foreground">Duration unit</label>
              <div className="relative">
                <select id="plan-duration-unit" className={`${fieldClass} appearance-none pr-9`} value={values.durationUnit} onChange={(event) => update('durationUnit', event.target.value as PlanDurationUnit)}>
                  <option value="day">Days</option>
                  <option value="month">Months</option>
                  <option value="year">Years</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="plan-price" className="text-sm font-medium text-foreground">Price (INR) <span className="text-red-600">*</span></label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">₹</span>
              <input id="plan-price" type="number" min="0.01" step="0.01" className={`${fieldClass} mt-0 pl-8`} value={values.priceRupees} onChange={(event) => update('priceRupees', event.target.value)} placeholder="1500" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">The application stores monetary values in paise.</p>
            {errors.priceRupees && <p className="mt-1 text-xs text-red-600">{errors.priceRupees}</p>}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/30 p-3">
            <input type="checkbox" checked={values.isActive} onChange={(event) => update('isActive', event.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
            <span>
              <span className="block text-sm font-medium text-foreground">Available for new memberships</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">Inactive plans remain visible for historical records but cannot be selected for new memberships.</span>
            </span>
          </label>

          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>
            <button type="submit" className={primaryButtonClass}>{plan ? 'Save changes' : 'Create plan'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  detail,
}: {
  label: string
  value: string
  icon: typeof CircleDollarSign
  detail: string
}) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
      </div>
    </article>
  )
}

function PlanCard({
  plan,
  onEdit,
  onToggleActive,
}: {
  plan: GymPlan
  onEdit: () => void
  onToggleActive: () => void
}) {
  return (
    <article className="flex min-h-[248px] flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-foreground">{plan.name}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{formatPlanDuration(plan.durationValue, plan.durationUnit)}</p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${plan.isActive ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-slate-500/10 text-slate-600 dark:text-slate-300'}`}>
          {plan.isActive ? 'Active' : 'Inactive'}
        </span>
      </div>

      <p className="mt-4 min-h-10 text-sm leading-5 text-muted-foreground">
        {plan.description || 'No description has been added for this plan.'}
      </p>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Plan price</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-foreground">{formatPlanPrice(plan.pricePaise)}</span>
          <span className="text-xs text-muted-foreground">for {formatPlanDuration(plan.durationValue, plan.durationUnit)}</span>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 pt-5">
        <button type="button" onClick={onEdit} className={secondaryButtonClass}>
          <Edit3 className="size-4" /> Edit plan
        </button>
        <button
          type="button"
          onClick={onToggleActive}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          title={plan.isActive ? 'Deactivate plan' : 'Activate plan'}
        >
          {plan.isActive ? <ToggleRight className="size-4 text-emerald-600" /> : <ToggleLeft className="size-4" />}
          {plan.isActive ? 'Deactivate' : 'Activate'}
        </button>
      </div>
    </article>
  )
}

export function PlansPage() {
  const { plans, createPlan, updatePlan, setPlanActive } = usePlans()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [editingPlan, setEditingPlan] = useState<GymPlan | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const activePlans = plans.filter((plan) => plan.isActive)
  const inactivePlans = plans.filter((plan) => !plan.isActive)

  const filteredPlans = useMemo(() => {
    const query = search.trim().toLowerCase()
    const filtered = plans.filter((plan) => {
      const matchesSearch = !query || `${plan.name} ${plan.description ?? ''}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? plan.isActive : !plan.isActive)
      return matchesSearch && matchesStatus
    })

    return filtered.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'price-low') return a.pricePaise - b.pricePaise
      if (sortBy === 'price-high') return b.pricePaise - a.pricePaise
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [plans, search, statusFilter, sortBy])

  function handleSave(input: GymPlanInput) {
    if (editingPlan) {
      updatePlan(editingPlan.id, input)
      setEditingPlan(null)
    } else {
      createPlan(input)
      setIsCreating(false)
    }
  }

  const displayedPriceRange = activePlans.length
    ? `${formatPlanPrice(Math.min(...activePlans.map((plan) => plan.pricePaise)))} – ${formatPlanPrice(Math.max(...activePlans.map((plan) => plan.pricePaise)))}`
    : '—'

  return (
    <section className="flex min-h-full flex-col gap-6 p-4 pb-10 md:p-7 xl:p-8">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <span className="size-1.5 rounded-full bg-primary" /> Gym operations
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Plans &amp; Pricing</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">Create and manage the membership packages your gym offers.</p>
        </div>
        <button type="button" onClick={() => setIsCreating(true)} className={primaryButtonClass}>
          <Plus className="size-4" /> Create plan
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total plans" value={String(plans.length)} icon={ClipboardList} detail="All packages in your catalog" />
        <SummaryCard label="Active plans" value={String(activePlans.length)} icon={Check} detail="Available for new memberships" />
        <SummaryCard label="Inactive plans" value={String(inactivePlans.length)} icon={ToggleLeft} detail="Unavailable for new memberships" />
        <SummaryCard label="Active price range" value={displayedPriceRange} icon={CircleDollarSign} detail="Lowest to highest active plan price" />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} className={`${fieldClass} mt-0 pl-9`} placeholder="Search plans by name or description..." aria-label="Search plans" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="Filter plans by status">
              {([
                ['all', 'All plans'],
                ['active', 'Active'],
                ['inactive', 'Inactive'],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" onClick={() => setStatusFilter(value)} className={`rounded-md px-3 py-2 text-xs font-medium transition ${statusFilter === value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="relative">
              <select aria-label="Sort plans" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOption)} className={`${fieldClass} mt-0 min-w-40 appearance-none py-2.5 pr-9`}>
                <option value="newest">Recently added</option>
                <option value="name">Name: A to Z</option>
                <option value="price-low">Price: Low to high</option>
                <option value="price-high">Price: High to low</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
          <p className="text-sm font-medium text-foreground">Plan catalog <span className="ml-1 text-muted-foreground">({filteredPlans.length})</span></p>
          {(search || statusFilter !== 'all') && (
            <button type="button" onClick={() => { setSearch(''); setStatusFilter('all') }} className="text-xs font-medium text-primary hover:underline">Clear filters</button>
          )}
        </div>

        {filteredPlans.length ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filteredPlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                onEdit={() => setEditingPlan(plan)}
                onToggleActive={() => setPlanActive(plan.id, !plan.isActive)}
              />
            ))}
          </div>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><Search className="size-5" /></span>
            <h3 className="mt-4 font-semibold text-foreground">No plans found</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Try another search or change the status filter. You can also create a new plan.</p>
            <button type="button" onClick={() => { setSearch(''); setStatusFilter('all') }} className={`${secondaryButtonClass} mt-4`}>Reset filters</button>
          </div>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-5 text-muted-foreground">Deactivating a plan prevents it from being selected for new memberships. Existing memberships should retain their copied plan name, duration and price. Plans are deactivated rather than deleted so historical records remain understandable.</p>
      </div>

      {(isCreating || editingPlan) && (
        <PlanFormDialog
          key={editingPlan?.id ?? 'new-plan'}
          plan={editingPlan ?? undefined}
          plans={plans}
          onClose={() => { setIsCreating(false); setEditingPlan(null) }}
          onSave={handleSave}
        />
      )}
    </section>
  )
}

