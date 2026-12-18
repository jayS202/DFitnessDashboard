import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { defaultDashboardPeriod, type PeriodValue } from '../../data'

type DashboardNavigation = {
  pathname: string
  navigate: (pathname: string) => void
  period: PeriodValue
  setPeriod: (period: PeriodValue) => void
}

const DashboardNavigationContext = createContext<DashboardNavigation | null>(null)

export function DashboardNavigationProvider({
  children,
}: {
  children: ReactNode
}) {
  const [pathname, setPathname] = useState(
    () => window.location.pathname || '/',
  )
  const [period, setPeriod] = useState<PeriodValue>(defaultDashboardPeriod)

  useEffect(() => {
    function syncPathname() {
      setPathname(window.location.pathname || '/')
    }

    window.addEventListener('popstate', syncPathname)
    return () => window.removeEventListener('popstate', syncPathname)
  }, [])

  const navigate = useCallback((nextPathname: string) => {
    const normalizedPath = nextPathname.startsWith('/')
      ? nextPathname
      : `/${nextPathname}`

    if (window.location.pathname !== normalizedPath) {
      window.history.pushState({}, '', normalizedPath)
    }

    setPathname(normalizedPath)
  }, [])

  const value = useMemo(
    () => ({ pathname, navigate, period, setPeriod }),
    [pathname, navigate, period],
  )

  return (
    <DashboardNavigationContext.Provider value={value}>
      {children}
    </DashboardNavigationContext.Provider>
  )
}

export function useDashboardNavigation() {
  const context = useContext(DashboardNavigationContext)

  if (!context) {
    throw new Error(
      'useDashboardNavigation must be used within DashboardNavigationProvider',
    )
  }

  return context
}

export function DashboardLink({
  href,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { navigate } = useDashboardNavigation()

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    event.preventDefault()
    navigate(href)
  }

  return <a href={href} onClick={handleClick} {...props} />
}
