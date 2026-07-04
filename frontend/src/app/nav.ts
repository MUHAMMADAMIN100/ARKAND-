import type { IconName } from "@/shared/ui";
import type { Role } from "@/entities/session";

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  roles?: Role[]; // если не указано — доступно всем ролям
}

export const NAV: NavItem[] = [
  { to: "/", label: "Дашборд", icon: "dashboard" },
  {
    to: "/leads",
    label: "Заявки и брифы",
    icon: "leads",
    roles: ["owner", "admin", "chief_architect"],
  },
  {
    to: "/projects",
    label: "Проекты",
    icon: "projects",
    roles: ["owner", "admin", "chief_architect", "architect", "gen_planner", "structural", "adjacent", "geodesy"],
  },
  {
    to: "/tasks",
    label: "Мои задачи",
    icon: "check",
    roles: ["chief_architect", "architect", "gen_planner", "structural", "adjacent", "geodesy"],
  },
  {
    to: "/supervision",
    label: "Авторский надзор",
    icon: "supervision",
    roles: ["owner", "admin", "chief_architect", "survey_manager", "collection_manager"],
  },
  {
    to: "/collection",
    label: "Сбор оплат",
    icon: "money",
    roles: ["owner", "admin", "chief_architect", "collection_manager"],
  },
  {
    to: "/finance",
    label: "Финансы",
    icon: "finance",
    roles: ["owner", "admin", "cashier"],
  },
  {
    to: "/reports",
    label: "Отчёты",
    icon: "reports",
    roles: ["owner", "admin", "chief_architect"],
  },
  { to: "/kpi", label: "KPI", icon: "kpi", roles: ["owner", "admin", "chief_architect"] },
  { to: "/settings", label: "Настройки", icon: "settings", roles: ["owner", "admin"] },
  { to: "/admin", label: "Пользователи", icon: "admin", roles: ["owner", "admin"] },
];

export function canAccess(item: NavItem, role: Role): boolean {
  return !item.roles || item.roles.includes(role);
}

export function visibleNav(role: Role): NavItem[] {
  return NAV.filter((n) => canAccess(n, role));
}
