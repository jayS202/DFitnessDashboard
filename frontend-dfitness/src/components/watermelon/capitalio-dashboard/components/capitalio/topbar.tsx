import { Bell, ChevronRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { getPageTitle } from '../../gym-data'
import { useDashboardNavigation } from './navigation'

const today = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Kolkata',
}).format(new Date())

export function DashboardTopbar() {
  const { pathname, navigate } = useDashboardNavigation()
  const title = getPageTitle(pathname)

  return (
    <header className="flex min-h-[76px] shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 md:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="size-9 shrink-0 rounded-lg md:flex [&_svg]:size-[18px]" />
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span>Workspace</span>
            <ChevronRight className="size-3" />
            <span className="truncate">{title}</span>
          </div>
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground md:text-xl">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden text-xs text-muted-foreground lg:inline">{today}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="hidden h-9 gap-2 sm:inline-flex"
          onClick={() => navigate('/members')}
          title="Open member directory"
        >
          <Search className="size-4" />
          <span>Find members</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative size-9"
          onClick={() => navigate('/notifications')}
          aria-label="Open notifications"
          title="Notifications"
        >
          <Bell className="size-4" />
        </Button>
      </div>
    </header>
  )
}
