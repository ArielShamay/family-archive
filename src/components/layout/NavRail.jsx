import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { GitBranch, Images, Map, Search, Settings, Sun } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";
import { SPRING_GENTLE, haptic } from "@/lib/summer";

export const NAV_ITEMS = [
  { to: "/", label: "אלבומים", icon: Images, exact: true },
  { to: "/map", label: "מפה", icon: Map },
  { to: "/search", label: "חיפוש", icon: Search },
  { to: "/tree", label: "אנשים", icon: GitBranch },
];

export default function NavRail({ user }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = (item) => (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <aside className="fixed inset-y-3 right-3 z-30 hidden w-[232px] flex-col rounded-3xl glass px-3 py-5 shadow-glass lg:flex">
      <Link to="/" className="mb-7 flex items-center gap-3 px-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-golden-hour text-ink shadow-sun">
          <Sun className="h-6 w-6" />
        </span>
        <span className="font-display text-[19px] font-semibold leading-tight">הארכיון המשפחתי</span>
      </Link>

      <nav className="flex flex-col gap-1.5">
        {NAV_ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              aria-current={on ? "page" : undefined}
              onClick={() => haptic(8)}
              className="relative flex h-12 items-center gap-3 rounded-2xl px-3 text-[17px] font-medium text-muted-foreground transition-colors hover:text-ink"
            >
              {on && (
                <motion.span
                  layoutId="rail-pill"
                  className="absolute inset-0 rounded-2xl bg-golden-hour shadow-sun"
                  transition={SPRING_GENTLE}
                />
              )}
              <motion.span className="relative" animate={{ scale: on ? 1.1 : 1 }} transition={SPRING_GENTLE}>
                <item.icon className={on ? "h-5 w-5 text-ink" : "h-5 w-5"} strokeWidth={on ? 2.4 : 2} />
              </motion.span>
              <span className={`relative flex-1 ${on ? "text-ink" : ""}`}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto">
        <div className="mb-1 flex items-center gap-2 px-2">
          <NotificationBell />
          <span className="text-[15px] text-muted-foreground">התראות</span>
        </div>
        <Link to="/settings" className="flex h-14 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-accent/60">
          <span className="relative">
            <UserAvatar user={user} className="h-10 w-10 ring-2 ring-sun/60" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{user?.display_name || user?.full_name || "הפרופיל שלי"}</span>
            <span className="block text-sm text-muted-foreground">הגדרות ומשפחה</span>
          </span>
          <Settings className="h-5 w-5 text-muted-foreground" />
        </Link>
      </div>
    </aside>
  );
}