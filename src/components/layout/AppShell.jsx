import { useRef } from "react";
import { motion } from "framer-motion";
import { useRouterState } from "@tanstack/react-router";
import NavRail from "@/components/layout/NavRail";
import BottomTabs from "@/components/layout/BottomTabs";
import MobileTopBar from "@/components/layout/MobileTopBar";
import AppBackground from "@/components/summer/AppBackground";
import PullToRefresh from "@/components/common/PullToRefresh";
import { TabHistoryProvider } from "@/components/layout/TabHistory";
import { DUR } from "@/lib/summer";

// Canvases own their gestures: no pull-to-refresh over the map or the family tree.
const NO_PULL = new Set(["/map", "/tree"]);
const depth = (pathname) => pathname.split("/").filter(Boolean).length;

export default function AppShell({ user, children }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // A deeper screen is a push forward, a shallower one is a step back: the new page enters
  // from the inline start on a push and from the other side on a back, mirrored for RTL.
  const last = useRef({ path: pathname, depth: depth(pathname), direction: 1 });
  if (last.current.path !== pathname) {
    last.current = {
      path: pathname,
      depth: depth(pathname),
      direction: depth(pathname) >= last.current.depth ? 1 : -1,
    };
  }
  const direction = last.current.direction;

  return (
    // Each tab keeps its own trail and scroll position (see TabHistory).
    <TabHistoryProvider>
    <div className="relative min-h-screen">
      <AppBackground />
      <NavRail user={user} />
      {/* Page bottom padding always clears the tab bar plus the safe-area inset. */}
      <div className="relative pb-[calc(var(--tabs-h)+28px)] lg:pb-10 lg:pr-[248px]">
        <MobileTopBar user={user} />
        <main className="mx-auto w-full max-w-[1400px] px-4 lg:px-8">
          <PullToRefresh enabled={!NO_PULL.has(pathname)}>
            {/* Opacity and a short slide. The slide settles back to x:0, which framer writes as
                `transform: none`, so this wrapper never becomes the containing block for the
                position:fixed children of a page (map sheet, upload panel, floating buttons). */}
            <motion.div
              key={pathname}
              initial={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: DUR.base, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </PullToRefresh>
        </main>
      </div>
      <BottomTabs />
    </div>
    </TabHistoryProvider>
  );
}