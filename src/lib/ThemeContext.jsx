import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { THEME_KEY, applyTheme, resolveTheme } from "@/lib/theme";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const [preference, setPreferenceState] = useState("light");
  const [tick, setTick] = useState(0);

  // The choice on this device wins for instant start; otherwise the one saved on the account.
  useEffect(() => {
    let stored = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {
      stored = null;
    }
    if (stored) setPreferenceState(stored);
    else if (user?.theme_preference) setPreferenceState(user.theme_preference);
  }, [user?.theme_preference]);

  // "לפי השעה" has to cross the sunset while the app stays open.
  useEffect(() => {
    if (preference !== "auto") return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [preference]);

  const resolved = useMemo(() => resolveTheme(preference), [preference, tick]);

  useEffect(() => {
    applyTheme(resolved);
  }, [resolved]);

  const setPreference = useCallback((next) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private mode: the choice still holds for this session */
    }
    base44.auth.updateMe({ theme_preference: next }).catch(() => {});
  }, []);

  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) return { preference: "light", resolved: "light", setPreference: () => {} };
  return ctx;
}