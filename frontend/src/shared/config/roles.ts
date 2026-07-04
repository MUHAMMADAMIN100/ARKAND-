import type { Role } from "@/shared/types";

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Владелец (Довуд)",
  admin: "Администратор",
  chief_architect: "Гл. архитектор / рук. проекта",
  architect: "Архитектор",
  gen_planner: "Ген. планист",
  structural: "Конструктор",
  adjacent: "Смежные разделы",
  geodesy: "Геодезия (Хушбахт)",
  survey_manager: "Менеджер обхода",
  collection_manager: "Менеджер сбора",
  cashier: "Кассир",
};

export const EXECUTOR_ROLES: Role[] = ["architect", "gen_planner", "structural", "adjacent", "geodesy"];
export const MANAGEMENT_ROLES: Role[] = ["owner", "admin", "chief_architect"];
