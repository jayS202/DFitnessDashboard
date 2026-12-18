import DashboardLayout from './dashboard-layout'
import { DashboardNavigationProvider, useDashboardNavigation } from './components/capitalio/navigation'
import { OverviewPage } from '@/pages/overview/overview-page'
import { MembersPage } from '@/pages/members/members-page'
import { PlansPage } from '@/pages/plans/plans-page'
import { PlansProvider } from '@/pages/plans/plans-context'
import { ModulePlaceholderPage } from '@/pages/shared/module-placeholder-page'

function DashboardRoute() {
  const { pathname } = useDashboardNavigation()
  const content = pathname === '/' || pathname === '/overview'
    ? <OverviewPage />
    : pathname === '/members' || pathname.startsWith('/members/')
      ? <MembersPage />
      : pathname === '/plans'
        ? <PlansPage />
        : <ModulePlaceholderPage pathname={pathname} />

  return <DashboardLayout>{content}</DashboardLayout>
}

export default function GymDashboardApp() {
  return (
    <DashboardNavigationProvider>
      <PlansProvider>
        <DashboardRoute />
      </PlansProvider>
    </DashboardNavigationProvider>
  )
}
