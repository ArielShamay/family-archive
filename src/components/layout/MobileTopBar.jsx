import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import { useUnreadNotifications } from "@/lib/queries";

export default function MobileTopBar({ user }) {
  const unread = useUnreadNotifications();
  return (
    <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between h-14 px-4 bg-background/95 backdrop-blur">
      <span className="font-heading font-bold text-lg">הארכיון המשפחתי</span>
      <div className="flex items-center gap-1">
        <Link to="/search" aria-label="חיפוש" className="h-12 w-12 flex items-center justify-center rounded-md text-muted-foreground">
          <Search className="h-6 w-6" />
        </Link>
        <Link to="/settings" aria-label="הגדרות ופרופיל" className="relative h-12 w-12 flex items-center justify-center">
          <UserAvatar user={user} className="h-9 w-9 text-sm" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}