export type PlanDurationUnit = 'day' | 'month' | 'year'

/** Mirrors the plans table. Monetary values are stored in paise. */
export type GymPlan = {
  id: string
  name: string
  description: string | null
  durationValue: number
  durationUnit: PlanDurationUnit
  pricePaise: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type GymPlanInput = Pick<
  GymPlan,
  'name' | 'description' | 'durationValue' | 'durationUnit' | 'pricePaise' | 'isActive'
>

export function formatPlanDuration(value: number, unit: PlanDurationUnit): string {
  const label = value === 1 ? unit : `${unit}s`
  return `${value} ${label}`
}

export function formatPlanPrice(pricePaise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(pricePaise / 100)
}
