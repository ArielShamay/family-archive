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
      <div className="relative pb-28 lg:pb-10 lg:pr-[248px]">
        <MobileTopBar user={user} />
        <main className="mx-auto w-full max-w-[1400px] px-4 lg:px-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 14, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: DUR.base, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <BottomTabs />
    </div>
  );
}