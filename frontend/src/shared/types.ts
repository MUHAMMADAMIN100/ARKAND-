// Общие доменные типы (нижний слой FSD). Не зависят ни от каких слоёв выше.

export type Role =
  | "owner"
  | "admin"
  | "chief_architect"
  | "architect"
  | "gen_planner"
  | "structural"
  | "adjacent"
  | "geodesy"
  | "survey_manager"
  | "collection_manager"
  | "cashier";

export interface User {
  id: number;
  full_name: string;
  username: string;
  email: string | null;
  phone: string | null;
  role: Role;
  position: string | null;
  is_active: boolean;
}

export interface Stage {
  id: number;
  project_id: number;
  type: string;
  order: number;
  due_date: string | null;
  status: string;
  started_at: string | null;
  done_at: string | null;
}

export interface Task {
  id: number;
  project_id: number;
  stage_id: number | null;
  title: string;
  description: string | null;
  assignee_id: number | null;
  assignee_role: string | null;
  due_date: string | null;
  status: string;
  created_by_id: number | null;
  created_at: string | null;
}
