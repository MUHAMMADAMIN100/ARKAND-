import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import "./app-shell.css";
import logo from "@/shared/assets/logo.png";
import { Avatar, Badge, Button, Icon, Loading, Modal } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { useAuthStore, useLogout } from "@/entities/session";
import { ROLE_LABELS } from "@/shared/config/roles";
import { visibleNav } from "@/app/nav";
import { useMarkAllRemindersRead, useMarkReminderRead, useMyReminders } from "@/entities/reminder";

const REM_LABEL: Record<string, string> = { payment: "Оплата", task: "Задача", stage: "Этап" };

function RemindersBell() {
  const rem = useMyReminders();
  const markRead = useMarkReminderRead();
  const markAll = useMarkAllRemindersRead();
  const [open, setOpen] = useState(false);
  const items = rem.data ?? [];
  const unread = items.filter((r) => !r.is_read).length;

  return (
    <>
      <button className="topbar__bell" onClick={() => setOpen(true)} aria-label="Напоминания">
        <Icon name="bell" size={20} />
        {unread > 0 && <span className="topbar__bell-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Напоминания"
        footer={unread > 0 ? <Button variant="secondary" onClick={() => markAll.mutate()}>Отметить все прочитанными</Button> : undefined}
      >
        {items.length === 0 ? (
          <div className="ak-empty"><div className="ak-empty__title">Напоминаний нет</div><div className="small">Здесь появятся сроки оплат, задач и этапов</div></div>
        ) : (
          <div className="stack gap-8">
            {items.map((r) => (
              <div
                key={r.id}
                className="row gap-10"
                style={{
                  padding: "11px 12px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  background: r.is_read ? "var(--surface)" : "var(--brand-050)",
                }}
              >
                <Badge tone={r.kind === "payment" ? "warning" : r.kind === "task" ? "info" : "brand"}>
                  {REM_LABEL[r.kind] ?? r.kind}
                </Badge>
                <div className="grow" style={{ minWidth: 0 }}>
                  <b className="small">{r.title}</b>
                  <div className="tiny muted">{r.body}</div>
                </div>
                {!r.is_read && (
                  <button className="ak-close" title="Прочитано" onClick={() => markRead.mutate(r.id)}>
                    <Icon name="check" size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  if (!user) return null;
  const items = visibleNav(user.role);
  const current = items.find((i) => i.to === location.pathname) ?? items.find((i) => i.to !== "/" && location.pathname.startsWith(i.to));

  return (
    <div className="shell">
      <aside className={cn("sidebar", open && "sidebar--open")}>
        <div className="sidebar__logo">
          <img src={logo} alt="Arkand" />
          <b>Проектная</b>
        </div>
        <nav className="nav">
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.to === "/"} className="nav__link">
              <Icon name={it.icon} size={19} />
              <span>{it.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__user">
          <Avatar name={user.full_name} sm />
          <div className="sidebar__user-info">
            <div className="name truncate">{user.full_name}</div>
            <div className="role truncate">{ROLE_LABELS[user.role]}</div>
          </div>
          <button className="ak-close" onClick={logout} title="Выйти">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      <div className={cn("scrim", open && "scrim--show")} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="hamburger" onClick={() => setOpen(true)} aria-label="Меню">
            <Icon name="menu" size={22} />
          </button>
          <div className="topbar__brand">
            <img src={logo} alt="Arkand" />
          </div>
          <div className="topbar__title">{current?.label ?? "Arkand · Проектная"}</div>
          <div className="topbar__user">
            <RemindersBell />
            <div className="meta">
              <div className="name">{user.full_name}</div>
              <div className="role">{ROLE_LABELS[user.role]}</div>
            </div>
            <Avatar name={user.full_name} />
          </div>
        </header>
        <main className="content fade-in" key={location.pathname}>
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
