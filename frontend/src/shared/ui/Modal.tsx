import { useEffect, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Icon } from "./icons";

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="ak-modal-overlay" onMouseDown={onClose}>
      <div className={cn("ak-modal", wide && "ak-modal--wide")} onMouseDown={(e) => e.stopPropagation()}>
        {title && (
          <div className="ak-modal__head">
            <div className="ak-modal__title">{title}</div>
            <button className="ak-close" onClick={onClose} aria-label="Закрыть">
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        <div className="ak-modal__body">{children}</div>
        {footer && <div className="ak-modal__foot">{footer}</div>}
      </div>
    </div>
  );
}
