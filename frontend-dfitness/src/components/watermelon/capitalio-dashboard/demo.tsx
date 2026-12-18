import DashboardLayout from './dashboard-layout'
import { DashboardNavigationProvider, useDashboardNavigation } from './components/capitalio/navigation'
import { OverviewPage } from '@/pages/overview/overview-page'
import { MembersPage } from '@/pages/members/members-page'
import { MembersProvider } from '@/pages/members/members-context'
import { PlansPage } from '@/pages/plans/plans-page'
import { PlansProvider } from '@/pages/plans/plans-context'
import { MembershipsPage } from '@/pages/memberships/memberships-page'
import { MembershipsProvider } from '@/pages/memberships/memberships-context'
import { PaymentsPage } from '@/pages/payments/payments-page'
import { PaymentsProvider } from '@/pages/payments/payments-context'
import { RemindersPage } from '@/pages/reminders/reminders-page'
import { RemindersProvider } from '@/pages/reminders/reminders-context'
import { NotificationsPage } from '@/pages/notifications/notifications-page'
import { NotificationsProvider } from '@/pages/notifications/notifications-context'
import { ReportsPage } from '@/pages/reports/reports-page'
import { SettingsPage } from '@/pages/settings/settings-page'
import { SettingsProvider } from '@/pages/settings/settings-context'
import { ActivityPage } from '@/pages/activity/activity-page'
import { ActivityProvider } from '@/pages/activity/activity-context'
import { ModulePlaceholderPage } from '@/pages/shared/module-placeholder-page'

function DashboardRoute() {
  const { pathname } = useDashboardNavigation()
  const content = pathname === '/' || pathname === '/overview'
    ? <OverviewPage />
    : pathname === '/members' || pathname.startsWith('/members/')
      ? <MembersPage />
      : pathname === '/plans'
        ? <PlansPage />
        : pathname === '/memberships' || pathname.startsWith('/memberships/')
          ? <MembershipsPage />
          : pathname === '/payments' || pathname.startsWith('/payments/')
            ? <PaymentsPage />
            : pathname === '/reminders' || pathname.startsWith('/reminders/')
              ? <RemindersPage />
              : pathname === '/notifications' || pathname.startsWith('/notifications/')
                ? <NotificationsPage />
                : pathname === '/reports' || pathname.startsWith('/reports/')
                  ? <ReportsPage />
                  : pathname === '/settings'
                    ? <SettingsPage />
                    : pathname === '/activity' || pathname.startsWith('/activity/')
                      ? <ActivityPage />
                      : <ModulePlaceholderPage pathname={pathname} />

  return <DashboardLayout>{content}</DashboardLayout>
}

export default function GymDashboardApp() {
  return (
    <DashboardNavigationProvider>
      <MembersProvider>
        <PlansProvider>
          <SettingsProvider>
            <MembershipsProvider>
              <PaymentsProvider>
                <RemindersProvider>
                  <NotificationsProvider>
                    <ActivityProvider>
                      <DashboardRoute />
                    </ActivityProvider>
                  </NotificationsProvider>
                </RemindersProvider>
              </PaymentsProvider>
            </MembershipsProvider>
          </SettingsProvider>
        </PlansProvider>
      </MembersProvider>
    </DashboardNavigationProvider>
  )
}
