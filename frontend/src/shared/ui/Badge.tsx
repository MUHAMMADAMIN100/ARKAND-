import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

export function Badge({ tone = "neutral", dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("ak-badge", `ak-badge--${tone}`, className)}>
      {dot && <span className="dot" />}
      {children}
    </span>
  );
}

/** Сопоставление статусов доменов с цветовыми тонами. */
export const STATUS_TONE: Record<string, Tone> = {
  // заявки
  inquiry: "info",
  brief: "warning",
  contract: "success",
  rejected: "danger",
  // проекты / этапы
  in_work: "info",
  on_approval: "warning",
  done: "success",
  locked: "neutral",
  // задачи
  todo: "neutral",
  in_progress: "info",
  // оплаты / начисления
  pending: "warning",
  paid: "success",
  overdue: "danger",
  due: "warning",
  // расходы
  approved: "success",
  approved_auto: "success",
  // надзор
  active: "info",
  paused: "neutral",
  finished: "success",
};

export function statusTone(status: string): Tone {
  return STATUS_TONE[status] ?? "neutral";
}
