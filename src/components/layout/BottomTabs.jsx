import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { NAV_ITEMS } from "@/components/layout/NavRail";
import { haptic } from "@/lib/summer";

// No overshoot: the blob stays inside the glass pill while it morphs between tabs.
const TAB_SPRING = { type: "spring", stiffness: 460, damping: 36, mass: 0.7 };

export default function BottomTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = (item) => (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="glass relative flex items-center gap-1 overflow-hidden rounded-full p-1.5 shadow-glass">
        {NAV_ITEMS.map((item) => {
          const on = active(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              aria-current={on ? "page" : undefined}
              onClick={() => haptic(8)}
              aria-label={item.label}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-medium"
            >
              {on && (
                <motion.span
                  layoutId="tab-blob"
                  className="absolute inset-0 rounded-full bg-golden-hour shadow-sun"
                  transition={TAB_SPRING}
                />
              )}
              <motion.span
                className="relative"
                animate={{ scale: on ? 1.1 : 1 }}
                transition={TAB_SPRING}
              >
                <item.icon className={on ? "h-6 w-6 text-ink" : "h-6 w-6 text-muted-foreground"} strokeWidth={on ? 2.4 : 2} />
              </motion.span>
              <span className={`relative ${on ? "text-ink" : "text-muted-foreground"}`}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}