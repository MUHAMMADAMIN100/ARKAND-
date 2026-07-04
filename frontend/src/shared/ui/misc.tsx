import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { initials } from "@/shared/lib/format";

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ak-page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <div className="ak-page-head__sub">{subtitle}</div>}
      </div>
      {actions && <div className="row gap-8 wrap">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  accent,
  tone,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  accent?: boolean;
  /** income → зелёный, expense → сигнальный красный, brand → вишнёвый (только не-денежные акценты) */
  tone?: "brand" | "income" | "expense";
}) {
  const toneClass =
    tone === "income"
      ? "ak-stat__income"
      : tone === "expense"
        ? "ak-stat__expense"
        : tone === "brand" || accent
          ? "ak-stat__accent"
          : "";
  return (
    <div className="ak-stat">
      <div className="ak-stat__label">{label}</div>
      <div className={cn("ak-stat__value", toneClass)}>{value}</div>
      {sub && <div className="ak-stat__sub">{sub}</div>}
    </div>
  );
}

export function Avatar({ name, sm }: { name: string; sm?: boolean }) {
  return <span className={cn("ak-avatar", sm && "ak-avatar--sm")}>{initials(name) || "?"}</span>;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="ak-progress">
      <div className="ak-progress__bar" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("ak-card", className)} style={{ padding: 18 }}>{children}</div>;
}
