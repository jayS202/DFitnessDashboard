import type { CSSProperties, ReactNode } from 'react'
import { DashboardSidebar } from './components/capitalio/sidebar'
import { DashboardTopbar } from './components/capitalio/topbar'
import { SidebarProvider } from '@/components/ui/sidebar'
import './dashboard.css'
import './gym-dashboard.css'

type DashboardLayoutProps = {
  children: ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <SidebarProvider
      defaultOpen
      className="gym-dashboard capitalio-dashboard h-svh overflow-hidden no-scrollbar"
      style={{ '--sidebar-width': '16.25rem' } as CSSProperties}
    >
      <DashboardSidebar />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-0">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
          <DashboardTopbar />
          <div className="min-h-0 flex-1 overflow-y-auto bg-background">
            {children}
          </div>
        </div>
      </main>
    </SidebarProvider>
  )
}
