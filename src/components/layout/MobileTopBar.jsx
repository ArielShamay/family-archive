import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/NavRail";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";

// The four bottom-tab screens are the roots: they show the brand, everything else goes back.
const ROOTS = new Set(NAV_ITEMS.map((item) => item.to));

/** iOS navigation bar: translucent, hairline separator, tinted trailing actions. */
export default function MobileTopBar({ user }) {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const atRoot = ROOTS.has(pathname);

  return (
    <header
      className="chrome sticky top-0 z-30 border-b border-border/60 lg:hidden"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex h-12 items-center justify-between px-4">
        {atRoot ? (
          <span className="truncate text-[17px] font-semibold tracking-[-0.01em]">הארכיון המשפחתי</span>
        ) : (
          <button
            type="button"
            onClick={() => router.history.back()}
            aria-label="חזרה"
            className="-ms-2 flex h-11 items-center gap-0.5 rounded-xl pe-2 text-[17px] text-primary"
          >
            {/* In RTL the back chevron points to the right. */}
            <ChevronRight className="h-6 w-6" strokeWidth={2.4} />
            חזרה
          </button>
        )}
        <div className="flex items-center gap-0.5">
          <NotificationBell />
          <Link to="/search" aria-label="חיפוש" className="flex h-11 w-11 items-center justify-center text-primary">
            <Search className="h-[22px] w-[22px]" strokeWidth={2} />
          </Link>
          <Link to="/settings" aria-label="הגדרות ופרופיל" className="flex h-11 w-11 items-center justify-center">
            <UserAvatar user={user} className="h-8 w-8 text-[13px]" />
          </Link>
        </div>
      </div>
    </header>
  );
}