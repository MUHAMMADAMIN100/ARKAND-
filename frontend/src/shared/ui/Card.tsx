import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("ak-card", className)}>{children}</div>;
}

export function CardHead({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ak-card__head">
      <div className="ak-card__title">{title}</div>
      {actions && <div className="right row gap-8">{actions}</div>}
    </div>
  );
}

export function CardBody({ children, flush, className }: { children: ReactNode; flush?: boolean; className?: string }) {
  return <div className={cn("ak-card__body", flush && "ak-card__body--flush", className)}>{children}</div>;
}

export function InfoRow({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="ak-info">
      <span className="ak-info__k">{k}</span>
      <span className="ak-info__v">{v}</span>
    </div>
  );
}
