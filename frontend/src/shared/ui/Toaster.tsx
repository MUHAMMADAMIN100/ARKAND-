import { useToastStore } from "@/shared/lib/toast";
import { cn } from "@/shared/lib/cn";

export function Toaster() {
  const items = useToastStore((s) => s.items);
  const remove = useToastStore((s) => s.remove);
  return (
    <div className="ak-toast-wrap">
      {items.map((t) => (
        <div key={t.id} className={cn("ak-toast", `ak-toast--${t.kind}`)} onClick={() => remove(t.id)}>
          <span className="ak-toast__bar" />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
