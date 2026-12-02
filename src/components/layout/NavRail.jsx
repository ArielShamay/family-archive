import { Link } from "@tanstack/react-router";
import { GitBranch, Images, Map, Search, Settings } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import { useUnreadNotifications } from "@/lib/queries";

export const NAV_ITEMS = [
  { to: "/", label: "אלבומים", icon: Images, exact: true },
  { to: "/map", label: "מפה", icon: Map, soon: true },
  { to: "/search", label: "חיפוש", icon: Search },
  { to: "/tree", label: "אנשים", icon: GitBranch },
];

export default function NavRail({ user }) {
  const unread = useUnreadNotifications();
  return (
    <aside className="hidden lg:flex fixed inset-y-0 right-0 w-[240px] flex-col border-l bg-card px-4 py-6 z-30">
      <Link to="/" className="flex items-center gap-3 px-2 mb-8">
        <span className="h-11 w-11 rounded-md bg-accent text-accent-foreground flex items-center justify-center">
          <Images className="h-6 w-6" />
        </span>
        <span className="font-heading font-bold text-lg leading-tight">הארכיון המשפחתי</span>
      </Link>
      <nav className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.exact }}
            className="flex items-center gap-3 h-12 px-3 rounded-md text-[17px] font-medium text-muted-foreground hover:bg-secondary transition-colors duration-150"
            activeProps={{ className: "!bg-accent !text-accent-foreground" }}
          >
            <item.icon className="h-5 w-5" />
            <span className="flex-1">{item.label}</span>
            {item.soon && <span className="text-xs font-medium rounded-full bg-secondary px-2 py-0.5">בקרוב</span>}
          </Link>
        ))}
      </nav>
      <div className="mt-auto">
        <Link
          to="/settings"
          className="flex items-center gap-3 h-14 px-2 rounded-md hover:bg-secondary transition-colors duration-150"
        >
          <span className="relative">
            <UserAvatar user={user} className="h-10 w-10" />
            {unread > 0 && (
              <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-medium truncate">{user?.display_name || user?.full_name || "הפרופיל שלי"}</span>
            <span className="block text-sm text-muted-foreground">הגדרות ומשפחה</span>
          </span>
          <Settings className="h-5 w-5 text-muted-foreground" />
        </Link>
      </div>
    </aside>
  );
}