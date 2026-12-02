// Starter template (Server Component). Copy to src/components/admin/AdminSidebar.tsx,
// register the path as admin.components.Nav in payload.config.ts, then run
// `pnpm generate:importmap`. Brand values, groups, and slugs come from PROJECT.md
// and admin.group. Confirm visibleEntities / groupNavItems signatures against the
// pinned Payload 3 version before shipping a client project.
import type { ServerProps } from 'payload'
import { getTranslation } from '@payloadcms/translations'
import { EntityType, groupNavItems } from '@payloadcms/ui/shared'

import { AdminSidebarClient } from './AdminSidebarClient'

type DashboardItem = { label: string; href: string }
type SidebarGroup = { label: string; items: DashboardItem[] }

export async function AdminSidebar(props: ServerProps) {
  const { payload, user, permissions, visibleEntities, i18n } = props
  const visibleCollections = visibleEntities?.collections ?? []
  const visibleGlobals = visibleEntities?.globals ?? []

  // Respect Payload RBAC: never render a link the user cannot read.
  const collections = payload.config.collections.filter(
    (collection) =>
      visibleCollections.includes(collection.slug) &&
      !collection.admin?.hidden?.({ user }) &&
      permissions?.collections?.[collection.slug]?.read,
  )
  const globals = payload.config.globals.filter(
    (global) =>
      visibleGlobals.includes(global.slug) &&
      !global.admin?.hidden?.({ user }) &&
      permissions?.globals?.[global.slug]?.read,
  )

  const groups: SidebarGroup[] = groupNavItems(
    [
      ...collections.map((entity) => ({ type: EntityType.collection, entity })),
      ...globals.map((entity) => ({ type: EntityType.global, entity })),
    ],
    permissions ?? {},
    i18n,
  ).map((group) => ({
    label: getTranslation(group.label, i18n),
    items: group.entities.map((entity) => ({
      label: getTranslation(entity.label, i18n),
      href: `/admin/${entity.type}/${entity.slug}`,
    })),
  }))

  const dashboardItem: DashboardItem = { label: 'Dashboard', href: '/admin' }

  return (
    <AdminSidebarClient
      groups={groups}
      dashboardItem={dashboardItem}
      user={{ name: user?.email ?? 'User', role: String(user?.role ?? 'editor') }}
    />
  )
}
