import { Link } from "@tanstack/react-router";
import { Search, Sun } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";

export default function MobileTopBar({ user }) {
  return (
    <header className="sticky top-0 z-30 lg:hidden">
      <div className="mx-3 mt-2 flex h-14 items-center justify-between rounded-full glass px-3 shadow-glass">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
            <Sun className="h-4 w-4" />
          </span>
          <span className="font-display text-[17px] font-semibold">הארכיון המשפחתי</span>
        </Link>
        <div className="flex items-center gap-0.5">
          <NotificationBell />
          <Link to="/search" aria-label="חיפוש" className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground">
            <Search className="h-6 w-6" />
          </Link>
          <Link to="/settings" aria-label="הגדרות ופרופיל" className="flex h-11 w-11 items-center justify-center">
            <UserAvatar user={user} className="h-9 w-9 text-sm ring-2 ring-sun/60" />
          </Link>
        </div>
      </div>
    </header>
  );
}