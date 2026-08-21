import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { AppLayout } from '@/layouts/AppLayout'
import { AuthLayout } from '@/layouts/AuthLayout'

import { paths } from './paths'
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute'
import { RoleGuard } from './RoleGuard'

/**
 * Every route is code-split.
 *
 * The initial bundle carries the shell, the session store and the sign-in screen only;
 * feature pages arrive on demand, which keeps first paint fast for site offices on poor
 * connections.
 */
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'))

const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'))
const MyTasksPage = lazy(() => import('@/pages/tasks/MyTasksPage'))

// ------------------------------------------------------------------- sales CRM
const CrmHomePage = lazy(() => import('@/pages/crm/CrmHomePage'))
const DirectoryPage = lazy(() => import('@/pages/directory/DirectoryPage'))
const CompanyListPage = lazy(() => import('@/pages/companies/CompanyListPage'))
const CompanyDetailPage = lazy(() => import('@/pages/companies/CompanyDetailPage'))
const ContactListPage = lazy(() => import('@/pages/contacts/ContactListPage'))
const ContactDetailPage = lazy(() => import('@/pages/contacts/ContactDetailPage'))
const OpportunityListPage = lazy(() => import('@/pages/opportunities/OpportunityListPage'))
const OpportunityDetailPage = lazy(() => import('@/pages/opportunities/OpportunityDetailPage'))
const InteractionsPage = lazy(() => import('@/pages/interactions/InteractionsPage'))
const ProposalsPage = lazy(() => import('@/pages/proposals/ProposalsPage'))
const CrmReportsPage = lazy(() => import('@/pages/reports/CrmReportsPage'))

// --------------------------------------------------------------- bid follow-up
const CallQueuePage = lazy(() => import('@/pages/bidding/CallQueuePage'))
const ProjectListPage = lazy(() => import('@/pages/bidding/ProjectListPage'))
const ProjectDetailPage = lazy(() => import('@/pages/bidding/ProjectDetailPage'))
const BidderDetailPage = lazy(() => import('@/pages/bidding/BidderDetailPage'))
const BidReportsPage = lazy(() => import('@/pages/reports/BidReportsPage'))

// ------------------------------------------------------------------- workspace
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const ForbiddenPage = lazy(() => import('@/pages/ForbiddenPage'))

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path={paths.login} element={<LoginPage />} />
          <Route path={paths.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path={paths.resetPassword} element={<ResetPasswordPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to={paths.dashboard} replace />} />

          <Route element={<RoleGuard resource="dashboard" />}>
            <Route path={paths.dashboard} element={<DashboardPage />} />
          </Route>

          <Route element={<RoleGuard resource="tasks" />}>
            <Route path={paths.tasks} element={<MyTasksPage />} />
          </Route>

          {/* ------------------------------------------------------ sales CRM */}
          <Route element={<RoleGuard resource="opportunities" />}>
            <Route path={paths.crmHome} element={<CrmHomePage />} />
            <Route path={paths.opportunities} element={<OpportunityListPage />} />
            <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
          </Route>

          <Route element={<RoleGuard resource="companies" />}>
            <Route path={paths.directory} element={<DirectoryPage />} />
            <Route path={paths.companies} element={<CompanyListPage />} />
            <Route path="/companies/:id" element={<CompanyDetailPage />} />
            {/* The same directory, filtered to bid parties (Module 15). */}
            <Route path={paths.subcontractors} element={<CompanyListPage bidPartiesOnly />} />
          </Route>

          <Route element={<RoleGuard resource="contacts" />}>
            <Route path={paths.contacts} element={<ContactListPage />} />
            <Route path="/contacts/:id" element={<ContactDetailPage />} />
          </Route>

          <Route element={<RoleGuard resource="interactions" />}>
            <Route path={paths.interactions} element={<InteractionsPage />} />
          </Route>

          <Route element={<RoleGuard resource="proposals" />}>
            <Route path={paths.proposals} element={<ProposalsPage />} />
          </Route>

          {/* -------------------------------------------------- bid follow-up */}
          <Route element={<RoleGuard resource="bidders" />}>
            <Route path={paths.callQueue} element={<CallQueuePage />} />
            <Route path="/bidders/:id" element={<BidderDetailPage />} />
          </Route>

          <Route element={<RoleGuard resource="projects" />}>
            <Route path={paths.projects} element={<ProjectListPage />} />
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
          </Route>

          {/* ------------------------------------------------------- reports */}
          <Route element={<RoleGuard resource="reports" />}>
            <Route path={paths.crmReports} element={<CrmReportsPage />} />
            <Route path={paths.bidReports} element={<BidReportsPage />} />
          </Route>

          <Route element={<RoleGuard resource="notifications" />}>
            <Route path={paths.notifications} element={<NotificationsPage />} />
          </Route>

          <Route path={paths.settings} element={<SettingsPage />} />
          <Route path={paths.forbidden} element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
