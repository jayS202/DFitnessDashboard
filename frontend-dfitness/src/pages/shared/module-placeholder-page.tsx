import { ArrowLeft, Construction } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getPageTitle } from '@/components/watermelon/capitalio-dashboard/gym-data'
import { useDashboardNavigation } from '@/components/watermelon/capitalio-dashboard/components/capitalio/navigation'

function getModuleDescription(pathname: string) {
  if (pathname.startsWith('/members')) {
    return 'The member directory, registration form, member profiles, workout goals and archive workflow will live here.'
  }
  if (pathname.startsWith('/memberships')) {
    return 'Create memberships, select plans, set dates, review overlapping memberships and track renewals and expirations here.'
  }
  if (pathname.startsWith('/plans')) {
    return 'Create and manage gym plans, pricing, duration and availability for new memberships.'
  }
  if (pathname.startsWith('/payments')) {
    return 'Review collections, record offline payments, create online payment links and investigate failed transactions.'
  }
  if (pathname.startsWith('/reminders')) {
    return 'Monitor WhatsApp expiry reminders, delivery status, attempts and failures for members who have opted in.'
  }
  if (pathname.startsWith('/notifications')) {
    return 'Review payment events, expired payment links, late-payment alerts and reminder failures.'
  }
  if (pathname.startsWith('/reports')) {
    return 'Explore revenue, membership, member-growth and plan-performance reports over a selected date range.'
  }
  if (pathname.startsWith('/settings')) {
    return 'Manage gym information, owner details, timezone, currency and reminder preferences.'
  }
  if (pathname.startsWith('/activity')) {
    return 'Review the audit history of important member, membership and payment changes.'
  }
  return 'This area is reserved for the next Gym Management System module.'
}

export function ModulePlaceholderPage({ pathname }: { pathname: string }) {
  const { navigate } = useDashboardNavigation()
  const title = getPageTitle(pathname)

  return (
    <section className="mx-auto flex w-full max-w-[1100px] flex-col p-4 py-8 md:p-8">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgb(24_34_25/3%)] md:p-10">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-[#edf5e2] text-[#648d35]">
          <Construction className="size-6" />
        </div>
        <span className="mt-6 inline-flex rounded-full border border-[#e1e9d8] bg-[#f4f8ef] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#668b3b]">
          MODULE SCAFFOLD
        </span>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {getModuleDescription(pathname)}
        </p>
        <p className="mt-4 max-w-2xl text-xs leading-5 text-muted-foreground">
          The navigation and page shell are in place. This module will be implemented in the next development steps; no backend records are connected yet.
        </p>
        <Button className="mt-7" variant="outline" onClick={() => navigate('/')}>
          <ArrowLeft className="size-4" />
          Back to overview
        </Button>
      </div>
    </section>
  )
}
