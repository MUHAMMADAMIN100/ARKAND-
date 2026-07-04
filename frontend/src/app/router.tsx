import { lazy, Suspense, type ReactElement } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppShell } from "@/widgets/app-shell/AppShell";
import { useAuthStore } from "@/entities/session";
import type { Role } from "@/shared/types";
import { EXECUTOR_ROLES, MANAGEMENT_ROLES } from "@/shared/config/roles";
import { Loading, EmptyState } from "@/shared/ui";

// Разбиение бандла по маршрутам — каждая страница грузится по требованию (мгновенный первый вход).
const LoginPage = lazy(() => import("@/pages/login/LoginPage").then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import("@/pages/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const LeadsPage = lazy(() => import("@/pages/leads/LeadsPage").then((m) => ({ default: m.LeadsPage })));
const LeadDetailPage = lazy(() => import("@/pages/leads/LeadDetailPage").then((m) => ({ default: m.LeadDetailPage })));
const ProjectsPage = lazy(() => import("@/pages/projects/ProjectsPage").then((m) => ({ default: m.ProjectsPage })));
const ProjectDetailPage = lazy(() => import("@/pages/projects/ProjectDetailPage").then((m) => ({ default: m.ProjectDetailPage })));
const MyTasksPage = lazy(() => import("@/pages/tasks/MyTasksPage").then((m) => ({ default: m.MyTasksPage })));
const SupervisionPage = lazy(() => import("@/pages/supervision/SupervisionPage").then((m) => ({ default: m.SupervisionPage })));
const SupervisionDetailPage = lazy(() => import("@/pages/supervision/SupervisionDetailPage").then((m) => ({ default: m.SupervisionDetailPage })));
const CollectionPage = lazy(() => import("@/pages/collection/CollectionPage").then((m) => ({ default: m.CollectionPage })));
const FinancePage = lazy(() => import("@/pages/finance/FinancePage").then((m) => ({ default: m.FinancePage })));
const ReportsPage = lazy(() => import("@/pages/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const KpiPage = lazy(() => import("@/pages/kpi/KpiPage").then((m) => ({ default: m.KpiPage })));
const SettingsPage = lazy(() => import("@/pages/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import("@/pages/admin/AdminPage").then((m) => ({ default: m.AdminPage })));

function RequireAuth({ children }: { children: ReactElement }) {
  const token = useAuthStore((s) => s.token);
  const ready = useAuthStore((s) => s.ready);
  const user = useAuthStore((s) => s.user);
  if (!token) return <Navigate to="/login" replace />;
  if (!ready || !user) return <Loading />;
  return children;
}

function RequireRole({ roles, children }: { roles?: Role[]; children: ReactElement }) {
  const user = useAuthStore((s) => s.user);
  if (roles && user && !roles.includes(user.role)) {
    return <EmptyState icon="🔒" title="Нет доступа" hint="У вашей роли нет прав на этот раздел." />;
  }
  return children;
}

const g = (el: ReactElement, roles?: Role[]) => <RequireRole roles={roles}>{el}</RequireRole>;

const MANAGE: Role[] = MANAGEMENT_ROLES;
const EXEC: Role[] = [...MANAGEMENT_ROLES, ...EXECUTOR_ROLES];

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <Suspense fallback={<Loading />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "leads", element: g(<LeadsPage />, MANAGE) },
      { path: "leads/:id", element: g(<LeadDetailPage />, MANAGE) },
      { path: "projects", element: g(<ProjectsPage />, EXEC) },
      { path: "projects/:id", element: g(<ProjectDetailPage />, EXEC) },
      { path: "tasks", element: g(<MyTasksPage />) },
      { path: "supervision", element: g(<SupervisionPage />, ["owner", "admin", "chief_architect", "survey_manager", "collection_manager"]) },
      { path: "supervision/:id", element: g(<SupervisionDetailPage />, ["owner", "admin", "chief_architect", "survey_manager", "collection_manager"]) },
      { path: "collection", element: g(<CollectionPage />, ["owner", "admin", "chief_architect", "collection_manager"]) },
      { path: "finance", element: g(<FinancePage />, ["owner", "admin", "cashier"]) },
      { path: "reports", element: g(<ReportsPage />, MANAGE) },
      { path: "kpi", element: g(<KpiPage />, MANAGE) },
      { path: "settings", element: g(<SettingsPage />, ["owner", "admin"]) },
      { path: "admin", element: g(<AdminPage />, ["owner", "admin"]) },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
