import type { LucideIcon } from 'lucide-react'
import {
  Bell,
  BarChart3,
  ClipboardList,
  History,
  IdCard,
  LayoutDashboard,
  MessageCircle,
  Settings,
  Users,
  Wallet,
} from 'lucide-react'

export type GymNavigationItem = {
  name: string
  href: string
  icon: LucideIcon
  pageTitle?: string
}

export type GymNavigationSection = {
  label?: string
  collapsible?: boolean
  defaultOpen?: boolean
  items: GymNavigationItem[]
}

export const sidebarSections = {
  main: [
    {
      label: 'WORKSPACE',
      collapsible: false,
      items: [{ name: 'Overview', href: '/', icon: LayoutDashboard, pageTitle: 'Gym overview' }],
    },
    {
      label: 'GYM OPERATIONS',
      collapsible: true,
      defaultOpen: true,
      items: [
        { name: 'Members', href: '/members', icon: Users },
        { name: 'Memberships', href: '/memberships', icon: IdCard },
        { name: 'Plans & Pricing', href: '/plans', icon: ClipboardList },
      ],
    },
    {
      label: 'FINANCE',
      collapsible: true,
      defaultOpen: true,
      items: [{ name: 'Payments', href: '/payments', icon: Wallet }],
    },
    {
      label: 'COMMUNICATIONS',
      collapsible: true,
      defaultOpen: true,
      items: [
        { name: 'WhatsApp Reminders', href: '/reminders', icon: MessageCircle },
        { name: 'Notifications', href: '/notifications', icon: Bell },
      ],
    },
    {
      label: 'INSIGHTS',
      collapsible: false,
      items: [{ name: 'Reports', href: '/reports', icon: BarChart3 }],
    },
  ] satisfies GymNavigationSection[],
  footer: {
    label: 'SYSTEM',
    items: [
      { name: 'Settings', href: '/settings', icon: Settings },
      { name: 'Activity Log', href: '/activity', icon: History },
    ],
  },
}

const navigationItems: GymNavigationItem[] = [
  ...sidebarSections.main.flatMap((section) => section.items),
  ...sidebarSections.footer.items,
]

export function getPageTitle(pathname: string) {
  if (pathname === '/members/new') return 'Add member'
  if (/^\/members\/[^/]+\/edit$/.test(pathname)) return 'Edit member'
  if (pathname === '/memberships/new') return 'New membership'
  if (pathname.startsWith('/members/')) return 'Member profile'
  if (pathname.startsWith('/memberships/')) return 'Membership details'
  if (pathname.startsWith('/payments/')) return 'Payment details'

  const matchingItem = navigationItems
    .filter(
      (item) =>
        item.href !== '/' &&
        (pathname === item.href || pathname.startsWith(`${item.href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]

  if (matchingItem) return matchingItem.pageTitle ?? matchingItem.name
  return navigationItems.find((item) => item.href === pathname)?.pageTitle ?? 'Gym overview'
}

export const currentUser = {
  name: 'Gym Owner',
  role: 'Administrator',
  initials: 'GO',
}

export const gymTimezone = 'Asia/Kolkata'
