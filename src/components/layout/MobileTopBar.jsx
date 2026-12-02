import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import UserAvatar from "@/components/layout/UserAvatar";
import NotificationBell from "@/components/notifications/NotificationBell";

export default function MobileTopBar({ user }) {
  return (
    <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between h-14 px-4 bg-background/95 backdrop-blur">
      <span className="font-heading font-bold text-lg">הארכיון המשפחתי</span>
      <div className="flex items-center gap-1">
        <NotificationBell />
        <Link to="/search" aria-label="חיפוש" className="h-12 w-12 flex items-center justify-center rounded-md text-muted-foreground">
          <Search className="h-6 w-6" />
        </Link>
        <Link to="/settings" aria-label="הגדרות ופרופיל" className="h-12 w-12 flex items-center justify-center">
          <UserAvatar user={user} className="h-9 w-9 text-sm" />
        </Link>
      </div>
    </header>
  );
}