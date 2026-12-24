import { useQueryClient } from "@tanstack/react-query";
import { Building2, Columns3, Handshake, LayoutDashboard, Users } from "lucide-react";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { Toaster } from "sonner";
import { api, useConnectionLost } from "../lib/api";
import { formatDate } from "../lib/dates";
import { useToday } from "../lib/useToday";
import { ConnectionBanner } from "./ConnectionBanner";
import { DeleteProvider } from "./ConfirmDelete";
import { FormProvider } from "./Forms";
import styles from "./Shell.module.css";
import { ThemeToggle } from "./ThemeToggle";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
  { to: "/deals", label: "Deals", icon: Handshake },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/organizations", label: "Organi\u00ADzations", name: "Organizations", icon: Building2 },
];

// Sonner sets its own colors in a stylesheet it adds at runtime. An inline style beats it,
// so messages follow the mode through the --message-* tokens.
const MESSAGE_COLORS = {
  "--normal-bg": "var(--message-bg)",
  "--normal-border": "var(--message-border)",
  "--normal-text": "var(--message-text)",
} as CSSProperties;

/** While the backend is out of reach, check every few seconds, and refresh everything once it's back. */
function useReconnect() {
  const lost = useConnectionLost();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!lost) return;
    const timer = window.setInterval(() => {
      api("/meta").then(
        () => queryClient.invalidateQueries(),
        () => {},
      );
    }, 3000);
    return () => window.clearInterval(timer);
  }, [lost, queryClient]);
}

export function Shell() {
  const today = useToday();
  const [day, year] = [formatDate(today).replace(/ \d{4}$/, ""), today.slice(0, 4)];
  useReconnect();

  return (
    <FormProvider>
      <DeleteProvider>
        <div className={styles.app}>
          <div className={styles.rail}>
            <Link to="/" className={styles.mark} aria-label="Accountable">
              A
            </Link>
            <nav className={styles.nav} aria-label="Sections">
              {SECTIONS.map(({ to, label, name, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  aria-label={name ?? label}
                  className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ""}`}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span aria-hidden="true">{label}</span>
                </NavLink>
              ))}
            </nav>
            <ThemeToggle />
            <div className={styles.date}>
              <time dateTime={today}>
                {day}
                <br />
                {year}
              </time>
            </div>
          </div>
          <div className={styles.content}>
            <ConnectionBanner />
            <div className={styles.outlet}>
              <Outlet />
            </div>
          </div>
        </div>
        <Toaster position="bottom-center" toastOptions={{ duration: 5000 }} style={MESSAGE_COLORS} />
      </DeleteProvider>
    </FormProvider>
  );
}

/** A standard page with its own scroll and padding. */
export function Page({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <main className={className ?? styles.page} aria-label={label}>
      {children}
    </main>
  );
}
