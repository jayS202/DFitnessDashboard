import { Collapsible } from '@base-ui/react/collapsible'
import { Dumbbell, ChevronDown } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { currentUser, sidebarSections, type GymNavigationItem, type GymNavigationSection } from '../../gym-data'
import { DashboardLink, useDashboardNavigation } from './navigation'
import { cn } from '@/lib/utils'

function Brand() {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Dumbbell className="size-5" strokeWidth={2.5} />
      </div>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-sm font-bold tracking-[0.12em] text-sidebar-accent-foreground">
          GYM MANAGER
        </span>
        <span className="mt-1 text-[10px] font-medium tracking-[0.18em] text-sidebar-muted-foreground">
          OWNER CONSOLE
        </span>
      </div>
    </div>
  )
}

function NavLinkButton({ item }: { item: GymNavigationItem }) {
  const { pathname } = useDashboardNavigation()
  const { isMobile, setOpenMobile } = useSidebar()
  const isActive =
    item.href === '/'
      ? pathname === '/' || pathname === '/overview'
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  const Icon = item.icon

  function handleClick() {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={item.name}
        isActive={isActive}
        className={cn(
          'h-10 gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/75 transition-colors',
          'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          'data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground',
          isActive && 'gym-active-sidebar-item',
        )}
        render={
          <DashboardLink
            href={item.href}
            onClick={handleClick}
            aria-current={isActive ? 'page' : undefined}
          />
        }
      >
        <Icon className="size-[17px] shrink-0" strokeWidth={1.8} />
        <span className="truncate">{item.name}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function SidebarSectionMenu({ items }: { items: GymNavigationItem[] }) {
  return (
    <SidebarGroupContent>
      <SidebarMenu className="gap-1">
        {items.map((item) => (
          <NavLinkButton key={item.href} item={item} />
        ))}
      </SidebarMenu>
    </SidebarGroupContent>
  )
}

function SidebarNavSection({ section }: { section: GymNavigationSection }) {
  if (section.collapsible) {
    return (
      <Collapsible.Root defaultOpen={section.defaultOpen ?? true}>
        <SidebarGroup className="gap-1 p-0">
          {section.label ? (
            <Collapsible.Trigger className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-sidebar-muted-foreground transition-colors hover:text-sidebar-foreground [&>svg]:size-3 [&>svg]:transition-transform data-panel-open:[&>svg]:rotate-180">
              {section.label}
              <ChevronDown />
            </Collapsible.Trigger>
          ) : null}
          <Collapsible.Panel>
            <SidebarSectionMenu items={section.items} />
          </Collapsible.Panel>
        </SidebarGroup>
      </Collapsible.Root>
    )
  }

  return (
    <SidebarGroup className="gap-1 p-0">
      {section.label ? (
        <SidebarGroupLabel className="px-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-sidebar-muted-foreground">
          {section.label}
        </SidebarGroupLabel>
      ) : null}
      <SidebarSectionMenu items={section.items} />
    </SidebarGroup>
  )
}

export function DashboardSidebar() {
  return (
    <Sidebar className="border-none! p-2 gym-sidebar">
      <SidebarHeader className="mb-5 flex-row items-center gap-2 px-3 pt-4 pb-2">
        <Brand />
      </SidebarHeader>

      <SidebarContent className="gap-4 px-2 pb-4">
        {sidebarSections.main.map((section) => (
          <SidebarNavSection key={section.label} section={section} />
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-3 px-3 pt-2 pb-3">
        <div className="border-t border-sidebar-border" />
        <SidebarGroup className="gap-1 p-0">
          <SidebarGroupLabel className="px-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-sidebar-muted-foreground">
            {sidebarSections.footer.label}
          </SidebarGroupLabel>
          <SidebarMenu className="gap-1">
            {sidebarSections.footer.items.map((item) => (
              <NavLinkButton key={item.href} item={item} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
        <div className="flex min-w-0 items-center gap-3 rounded-xl border border-sidebar-border bg-white/[0.04] p-3">
          <Avatar className="size-9 rounded-lg">
            <AvatarFallback className="rounded-lg bg-primary/15 text-xs font-semibold text-primary">
              {currentUser.initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-xs font-semibold text-sidebar-accent-foreground">
              {currentUser.name}
            </span>
            <span className="truncate text-[10px] text-sidebar-muted-foreground">
              {currentUser.role}
            </span>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
