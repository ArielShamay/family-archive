import { Link, useRouterState } from "@tanstack/react-router";
import { GitBranch, Images, Map, Search, Settings } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";
import { haptic } from "@/lib/summer";

export const NAV_ITEMS = [
  { to: "/", label: "אלבומים", icon: Images, exact: true },
  { to: "/map", label: "מפה", icon: Map },
  { to: "/search", label: "חיפוש", icon: Search },
  { to: "/tree", label: "אנשים", icon: GitBranch },
];

/** iPad-style sidebar: plain rows, a quiet fill for the current one, one blue tint. */
export default function NavRail({ user }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = (item) => (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <aside className="fixed inset-y-0 right-0 z-30 hidden w-[248px] flex-col border-l border-border/70 bg-background/80 px-3 py-5 backdrop-blur-xl lg:flex">
      <div className="mb-6 px-3">
        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.01em]">הארכיון המשפחתי</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">הזיכרונות של המשפחה</p>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              aria-current={on ? "page" : undefined}
              onClick={() => haptic(8)}
              className="relative flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium"
            >
              {on && <span aria-hidden className="absolute inset-0 rounded-[10px] bg-secondary" />}
              <item.icon
                className={on ? "relative h-5 w-5 text-primary" : "relative h-5 w-5 text-muted-foreground"}
                strokeWidth={on ? 2.2 : 1.8}
              />
              <span className={`relative flex-1 ${on ? "text-foreground" : "text-foreground/85"}`}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-border/70 pt-3">
        <div className="flex h-11 items-center gap-2 px-3">
          <NotificationBell />
          <span className="text-[15px] text-foreground/85">התראות</span>
        </div>
        <Link to="/settings" className="flex h-14 items-center gap-3 rounded-[10px] px-2">
          <UserAvatar user={user} className="h-9 w-9 text-[13px]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium">{user?.display_name || user?.full_name || "הפרופיל שלי"}</span>
            <span className="block text-[13px] text-muted-foreground">הגדרות ומשפחה</span>
          </span>
          <Settings className="h-5 w-5 text-muted-foreground" strokeWidth={1.8} />
        </Link>
      </div>
    </aside>
  );
}