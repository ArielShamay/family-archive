import NavRail from "@/components/layout/NavRail";
import BottomTabs from "@/components/layout/BottomTabs";
import MobileTopBar from "@/components/layout/MobileTopBar";

export default function AppShell({ user, children }) {
  return (
    <div className="min-h-screen bg-background">
      <NavRail user={user} />
      <div className="lg:pr-[240px] pb-24 lg:pb-8">
        <MobileTopBar user={user} />
        <main className="mx-auto w-full max-w-[1400px] px-4 lg:px-6">{children}</main>
      </div>
      <BottomTabs />
    </div>
  );
}