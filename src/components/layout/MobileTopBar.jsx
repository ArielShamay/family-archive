import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";

/** iOS navigation bar: translucent, hairline separator, tinted trailing actions. */
export default function MobileTopBar({ user }) {
  return (
    <header
      className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl lg:hidden"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex h-12 items-center justify-between px-4">
        <span className="truncate text-[17px] font-semibold tracking-[-0.01em]">הארכיון המשפחתי</span>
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