import {
  Bell,
  Building2,
  ClipboardList,
  Contact,
  FileBarChart,
  FileText,
  FolderKanban,
  HardHat,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  PhoneCall,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react'

import type { Resource } from '@/lib/permissions'
import { paths } from '@/routes/paths'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Capability resource required to see the item at all. */
  resource: Resource
  /** Which live counter, if any, to render as a badge. */
  badge?: 'myOverdue' | 'callQueue' | 'unreadNotifications'
  /** `end` matching, for routes that are a prefix of others. */
  end?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/**
 * Sidebar structure.
 *
 * Sales CRM and Bid Follow-up are separate groups because they are separate jobs, but
 * both read from the one shared directory — which is why Directory sits in the CRM group
 * and Bid Follow-up links to a *filtered view* of the same records rather than its own
 * address book.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: '',
    items: [
      { label: 'Dashboard', to: paths.dashboard, icon: LayoutDashboard, resource: 'dashboard' },
      { label: 'My Tasks', to: paths.tasks, icon: ListChecks, resource: 'tasks', badge: 'myOverdue' },
    ],
  },
  {
    label: 'Sales CRM',
    items: [
      { label: 'CRM Home', to: paths.crmHome, icon: Target, resource: 'opportunities', end: true },
      { label: 'Directory', to: paths.directory, icon: Users, resource: 'companies' },
      { label: 'Companies', to: paths.companies, icon: Building2, resource: 'companies' },
      { label: 'Contacts', to: paths.contacts, icon: Contact, resource: 'contacts' },
      { label: 'Opportunities', to: paths.opportunities, icon: ClipboardList, resource: 'opportunities' },
      { label: 'Interactions', to: paths.interactions, icon: MessageSquare, resource: 'interactions' },
      { label: 'Proposals', to: paths.proposals, icon: FileText, resource: 'proposals' },
      { label: 'CRM Reports', to: paths.crmReports, icon: FileBarChart, resource: 'reports' },
    ],
  },
  {
    label: 'Bid Follow-Up',
    items: [
      { label: 'Call Queue', to: paths.callQueue, icon: PhoneCall, resource: 'bidders', badge: 'callQueue' },
      { label: 'Projects', to: paths.projects, icon: FolderKanban, resource: 'projects' },
      { label: 'Subcontractors', to: paths.subcontractors, icon: HardHat, resource: 'companies' },
      { label: 'Bid Reports', to: paths.bidReports, icon: FileBarChart, resource: 'reports' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      {
        label: 'Notifications',
        to: paths.notifications,
        icon: Bell,
        resource: 'notifications',
        badge: 'unreadNotifications',
      },
    ],
  },
]

/** Flat list, used by breadcrumbs and the mobile navigation sheet. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items)

/** Bottom bar on phones — the five things people reach for most. */
export const MOBILE_TAB_PATHS = [
  paths.dashboard,
  paths.tasks,
  paths.callQueue,
  paths.opportunities,
  paths.directory,
]
