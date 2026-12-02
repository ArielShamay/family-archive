import { motion } from "framer-motion";
import { useRouterState } from "@tanstack/react-router";
import NavRail from "@/components/layout/NavRail";
import BottomTabs from "@/components/layout/BottomTabs";
import MobileTopBar from "@/components/layout/MobileTopBar";
import AppBackground from "@/components/summer/AppBackground";
import { DUR } from "@/lib/summer";

export default function AppShell({ user, children }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="relative min-h-screen">
      <AppBackground />
      <NavRail user={user} />
      {/* Page bottom padding always clears the tab bar plus the safe-area inset. */}
      <div className="relative pb-[calc(var(--tabs-h)+env(safe-area-inset-bottom)+28px)] lg:pb-10 lg:pr-[248px]">
        <MobileTopBar user={user} />
        <main className="mx-auto w-full max-w-[1400px] px-4 lg:px-8">
          {/* Opacity only: a transform here would turn this wrapper into the containing block
              for every position:fixed child (map sheet, upload panel, floating buttons). */}
          <motion.div
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: DUR.base, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <BottomTabs />
    </div>
  );
}