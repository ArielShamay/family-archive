import { createContext, useCallback, useContext, useEffect, useRef } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { NAV_ITEMS } from "@/components/layout/NavRail";

// Each bottom tab keeps its own trail: the last screen it showed and where it was scrolled to.
// A tab you have not used yet simply opens at its root.
const TabHistoryContext = createContext({ onTabPress: () => {} });

const inTab = (pathname) => {
  if (pathname === "/" || pathname.startsWith("/albums/")) return "/";
  if (pathname === "/map") return "/map";
  if (pathname === "/search") return "/search";
  if (pathname === "/tree" || pathname.startsWith("/people/")) return "/tree";
  return null;
};

const isActive = (item, pathname) => (item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`));

export function TabHistoryProvider({ children }) {
  const navigate = useNavigate();
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname;
  const memory = useRef(new Map());
  const restoreTo = useRef(null);

  // Remember where each tab was, on every scroll of a screen that belongs to one.
  useEffect(() => {
    let frame = 0;
    const save = () => {
      frame = 0;
      const tab = inTab(pathname);
      if (tab) memory.current.set(tab, { path: pathname, search: location.search, y: window.scrollY || 0 });
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(save);
    };
    save();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname, location.search]);

  // Put the page back where it was once the tab's screen has rendered.
  useEffect(() => {
    if (restoreTo.current == null) return undefined;
    const y = restoreTo.current;
    restoreTo.current = null;
    const timer = setTimeout(() => window.scrollTo(0, y), 90);
    return () => clearTimeout(timer);
  }, [pathname]);

  const onTabPress = useCallback(
    (item, event) => {
      // A modified click keeps the browser's own behaviour (new tab, download, …).
      if (event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey) return;
      event?.preventDefault();
      if (isActive(item, pathname)) {
        // Tapping the tab you are already on goes back to its root, at the top.
        if (pathname !== item.to) navigate({ to: item.to });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const saved = memory.current.get(item.to);
      if (saved && saved.path !== pathname) {
        restoreTo.current = saved.y;
        navigate({ to: saved.path, search: saved.search });
        return;
      }
      navigate({ to: item.to });
    },
    [navigate, pathname],
  );

  return <TabHistoryContext.Provider value={{ onTabPress }}>{children}</TabHistoryContext.Provider>;
}

export const useTabHistory = () => useContext(TabHistoryContext);

export { NAV_ITEMS };