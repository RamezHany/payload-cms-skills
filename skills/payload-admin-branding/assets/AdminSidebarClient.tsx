'use client'

// Starter template (Client Component). Copy beside AdminSidebar.tsx. Add
// lucide-react at the pinned version. Slug-to-icon mapping is parameterized:
// extend ICON_BY_SLUG per project; unknown slugs fall back to Layers.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useNav } from '@payloadcms/ui'
import {
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Image,
  Inbox,
  Layers,
  LayoutTemplate,
  LogOut,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

const ICON_BY_SLUG: Record<string, LucideIcon> = {
  posts: FileText,
  pages: LayoutTemplate,
  media: Image,
  leads: Inbox,
  bookings: CalendarDays,
  users: Users,
  'site-settings': Settings,
}

type Item = { label: string; href: string }
type Group = { label?: string; items: Item[] }
type Props = {
  groups: Group[]
  dashboardItem: Item
  user: { name: string; role: string }
}

const COLLAPSE_KEY = 'admin-sidebar-collapsed'

export function AdminSidebarClient({ groups, dashboardItem, user }: Props) {
  const pathname = usePathname()
  const { navOpen, setNavOpen } = useNav()
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === 'true')
    if (window.matchMedia('(min-width: 1025px)').matches) setNavOpen(true)
  }, [setNavOpen])

  useEffect(() => {
    document.body.dataset.sidebarCollapsed = String(collapsed)
    document.documentElement.style.setProperty('--nav-width', collapsed ? '72px' : '260px')
    window.localStorage.setItem(COLLAPSE_KEY, String(collapsed))
  }, [collapsed])

  // Leave the desktop nav alone: the desktop mount effect above keeps it open.
  const closeOnMobile = useCallback(() => {
    if (window.matchMedia('(max-width: 1024px)').matches) setNavOpen(false)
  }, [setNavOpen])

  // Auto-close the mobile drawer on route change.
  useEffect(() => {
    closeOnMobile()
  }, [pathname, closeOnMobile])

  const toggle = useCallback(() => setCollapsed((value) => !value), [])

  const renderItem = (item: Item) => {
    const Icon = ICON_BY_SLUG[item.href.split('/').pop() ?? ''] ?? Layers
    const active = pathname === item.href
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`tabeby-sidebar__item${active ? ' is-active' : ''}`}
        aria-current={active ? 'page' : undefined}
        title={item.label}
        onClick={closeOnMobile}
      >
        <Icon aria-hidden />
        <span className="tabeby-sidebar__item-label">{item.label}</span>
      </Link>
    )
  }

  return (
    <aside className={`nav${navOpen ? ' nav--nav-open' : ''}`} aria-label="Admin navigation">
      <div className="tabeby-sidebar">
        <div className="tabeby-sidebar__header">
          <span className="tabeby-sidebar__avatar" aria-hidden />
          <button
            type="button"
            className="tabeby-sidebar__toggle"
            onClick={toggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight aria-hidden /> : <ChevronsLeft aria-hidden />}
          </button>
        </div>

        <nav className="tabeby-sidebar__nav">
          {renderItem(dashboardItem)}
          {groups.map((group, index) => (
            <div key={group.label ?? index}>
              <div className="tabeby-sidebar__group-title">{group.label}</div>
              {group.items.map(renderItem)}
            </div>
          ))}
        </nav>

        <div className="tabeby-sidebar__footer">
          <div className="tabeby-sidebar__user">
            <span className="tabeby-sidebar__avatar" aria-hidden />
            <span>
              <span className="tabeby-sidebar__user-name">{user.name}</span>
              <span className="tabeby-sidebar__user-role">{user.role}</span>
            </span>
          </div>
          <Link href="/admin/logout" className="tabeby-sidebar__logout">
            <LogOut aria-hidden />
            <span className="tabeby-sidebar__logout-label">Log out</span>
          </Link>
        </div>
      </div>
    </aside>
  )
}
