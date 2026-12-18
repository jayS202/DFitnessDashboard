import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { initialPlans } from './mock-data'
import type { GymPlan, GymPlanInput } from './types'

type PlansContextValue = {
  plans: GymPlan[]
  createPlan: (input: GymPlanInput) => GymPlan
  updatePlan: (id: string, input: GymPlanInput) => void
  setPlanActive: (id: string, isActive: boolean) => void
}

const PlansContext = createContext<PlansContextValue | null>(null)

export function PlansProvider({ children }: { children: ReactNode }) {
  const [plans, setPlans] = useState<GymPlan[]>(initialPlans)

  const createPlan = useCallback((input: GymPlanInput) => {
    const now = new Date().toISOString()
    const plan: GymPlan = {
      ...input,
      id: `plan-${crypto.randomUUID()}`,
      createdAt: now,
      updatedAt: now,
    }
    setPlans((current) => [plan, ...current])
    return plan
  }, [])

  const updatePlan = useCallback((id: string, input: GymPlanInput) => {
    setPlans((current) =>
      current.map((plan) =>
        plan.id === id
          ? { ...plan, ...input, updatedAt: new Date().toISOString() }
          : plan,
      ),
    )
  }, [])

  const setPlanActive = useCallback((id: string, isActive: boolean) => {
    setPlans((current) =>
      current.map((plan) =>
        plan.id === id
          ? { ...plan, isActive, updatedAt: new Date().toISOString() }
          : plan,
      ),
    )
  }, [])

  const value = useMemo(
    () => ({ plans, createPlan, updatePlan, setPlanActive }),
    [plans, createPlan, updatePlan, setPlanActive],
  )

  return <PlansContext.Provider value={value}>{children}</PlansContext.Provider>
}

export function usePlans() {
  const context = useContext(PlansContext)
  if (!context) {
    throw new Error('usePlans must be used within PlansProvider')
  }
  return context
}
