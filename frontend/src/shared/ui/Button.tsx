import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  loading?: boolean;
  iconOnly?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  block,
  loading,
  iconOnly,
  className,
  disabled,
  children,
  ...rest
}: Props) {
  return (
    <button
      className={cn(
        "ak-btn",
        `ak-btn--${variant}`,
        size === "sm" && "ak-btn--sm",
        size === "lg" && "ak-btn--lg",
        block && "ak-btn--block",
        iconOnly && "ak-btn--icon",
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="ak-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : children}
    </button>
  );
}
