// Starter patterns for the unified clean card dashboard. Copy the pieces into
// src/components/admin/DashboardView.tsx, register that component as
// admin.components.views.dashboard.Component, then run `pnpm generate:importmap`.
// Counts come from the Payload Local API with overrideAccess: false and the
// current user; never hardcode a client name, logo, or count here.
import Link from 'next/link'
import type { ReactNode } from 'react'

export function DashboardShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="dash-shell">
      <header className="dash-header">
        <div>
          <h1>{title}</h1>
          <p className="dash-subtitle">{subtitle}</p>
        </div>
        <span className="dash-status-pill">● Live</span>
      </header>
      {children}
    </div>
  )
}

export function KpiCard({
  label,
  value,
  sub,
  href,
}: {
  label: string
  value: string | number
  sub: string
  href: string
}) {
  return (
    <Link href={href} className="dash-kpi">
      <div className="dash-kpi__label">{label}</div>
      <div className="dash-kpi__value">{value}</div>
      <div className="dash-kpi__sub">{sub}</div>
    </Link>
  )
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="dash-kpis">{children}</div>
}

export function SectionCard({
  title,
  action,
  children,
}: {
  title: string
  action?: { label: string; href: string }
  children: ReactNode
}) {
  return (
    <section className="dash-section">
      <div className="dash-section__header">
        <span>{title}</span>
        {action && <Link href={action.href}>{action.label}</Link>}
      </div>
      {children}
    </section>
  )
}

export function BreakdownCard({ label, count }: { label: string; count: string | number }) {
  return (
    <div className="dash-mini">
      <div className="dash-mini__label">{label}</div>
      <div className="dash-mini__count">{count}</div>
    </div>
  )
}

export function BreakdownGrid({ children }: { children: ReactNode }) {
  return <div className="dash-breakdown">{children}</div>
}

export function QuickChip({ label, href }: { label: string; href: string }) {
  return (
    <Link href={href} className="dash-chip">
      {label}
    </Link>
  )
}

export function CountPill({ children }: { children: ReactNode }) {
  return <span className="dash-pill">{children}</span>
}

export function Banner({
  tone,
  children,
}: {
  tone: 'warning' | 'error' | 'success' | 'info'
  children: ReactNode
}) {
  return <div className={`dash-banner dash-banner--${tone}`}>{children}</div>
}

export function UiFieldCard({ children }: { children: ReactNode }) {
  return <div className="dash-ui-card">{children}</div>
}

// Inputs use class="dash-input"; segmented toggles and live slot chips reuse
// --brand-primary for selected and --theme-elevation-100 for unavailable slots.
