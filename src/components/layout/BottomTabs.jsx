import { Link, useRouterState } from "@tanstack/react-router";
import { NAV_ITEMS } from "@/components/layout/NavRail";
import { useTabHistory } from "@/components/layout/TabHistory";
import { haptic } from "@/lib/summer";

/** iOS tab bar: full-width material, one tint color for the current tab, gray for the rest. */
export default function BottomTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { onTabPress } = useTabHistory();
  const active = (item) => (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <nav
      className="chrome fixed inset-x-0 bottom-0 z-40 border-t border-border/60 lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-stretch justify-around px-1 pt-1.5 pb-1">
        {NAV_ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              aria-current={on ? "page" : undefined}
              onClick={(event) => {
                haptic(8);
                // Back to where this tab was, or to its root when it is already showing.
                onTabPress(item, event);
              }}
              aria-label={item.label}
              className="flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1"
            >
              <item.icon
                className={on ? "h-[25px] w-[25px] text-primary" : "h-[25px] w-[25px] text-muted-foreground"}
                strokeWidth={on ? 2.2 : 1.8}
              />
              <span className={on ? "text-[10px] font-medium text-primary" : "text-[10px] font-medium text-muted-foreground"}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}