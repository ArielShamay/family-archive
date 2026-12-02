import { Link } from "@tanstack/react-router";
import { NAV_ITEMS } from "@/components/layout/NavRail";

export default function BottomTabs() {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-3">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.exact }}
            className="flex flex-col items-center justify-center gap-0.5 h-16 text-muted-foreground text-sm font-medium"
            activeProps={{ className: "!text-primary" }}
          >
            <item.icon className="h-6 w-6" />
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}