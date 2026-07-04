import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export function Spinner({ large }: { large?: boolean }) {
  return <span className={cn("ak-spinner", large && "ak-spinner--lg")} />;
}

export function Loading() {
  return (
    <div className="ak-loading">
      <Spinner large />
    </div>
  );
}

export function EmptyState({ icon = "📭", title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="ak-empty">
      <div className="ak-empty__icon">{icon}</div>
      <div className="ak-empty__title">{title}</div>
      {hint && <div className="small">{hint}</div>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

export function Skeleton({ h = 16, w = "100%", r = 8 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="ak-skel" style={{ height: h, width: w, borderRadius: r }} />;
}
