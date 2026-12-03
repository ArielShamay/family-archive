import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 68;
const MAX_PULL = 112;
const KEYS = ["albums", "media", "notifications", "map"];
// A pull never starts over a map, a canvas, a sheet or the photo viewer.
const BLOCKED = "[data-no-pull], canvas, .maplibregl-map, [role='dialog'], [role='alertdialog']";

/**
 * iOS pull-to-refresh: the page follows the finger from the very top, a spinner turns while
 * it is pulled, and releasing past the threshold refreshes the archive's data.
 * The transform exists only while a pull is in progress, so the wrapper is never a
 * containing block for position:fixed children at rest.
 */
export default function PullToRefresh({ enabled = true, children }) {
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const pullRef = useRef(0);
  const start = useRef(null);

  const move = useCallback((value) => {
    pullRef.current = value;
    setPull(value);
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    move(THRESHOLD);
    try {
      await Promise.all(KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
    } finally {
      setRefreshing(false);
      move(0);
    }
  }, [move, queryClient]);

  useEffect(() => {
    if (!enabled) return undefined;

    const onStart = (event) => {
      if (refreshing || event.touches.length !== 1) return;
      const scrolled = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrolled > 0) return;
      const touch = event.touches[0];
      if (touch.target?.closest?.(BLOCKED)) return;
      start.current = { x: touch.clientX, y: touch.clientY };
    };

    const onMove = (event) => {
      if (!start.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      const dy = touch.clientY - start.current.y;
      // Upward or sideways is a scroll or a swipe, never a pull.
      if (dy <= 0 || Math.abs(touch.clientX - start.current.x) > dy) {
        if (dy < 0) start.current = null;
        setDragging(false);
        move(0);
        return;
      }
      if (event.cancelable) event.preventDefault();
      setDragging(true);
      // A rubber band: the pull slows down as it grows.
      move(Math.min(MAX_PULL, dy * 0.5));
    };

    const onEnd = () => {
      if (!start.current) return;
      start.current = null;
      setDragging(false);
      if (pullRef.current >= THRESHOLD) refresh();
      else move(0);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, move, refresh, refreshing]);

  const active = pull > 0 || refreshing;
  const ready = pull >= THRESHOLD;

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center"
        style={{
          transform: `translate3d(0, ${pull - 46}px, 0)`,
          opacity: active ? 1 : 0,
          transition: dragging ? "none" : "transform 240ms ease, opacity 200ms ease",
        }}
      >
        <span className="material flex h-11 w-11 items-center justify-center rounded-full">
          <Loader2
            className={cn("h-5 w-5", refreshing ? "animate-spin text-primary" : "text-muted-foreground")}
            style={refreshing ? undefined : { transform: `rotate(${Math.min(pull * 3, 300)}deg)`, opacity: ready ? 1 : 0.7 }}
          />
        </span>
      </div>
      <div
        style={
          pull
            ? { transform: `translate3d(0, ${pull}px, 0)`, transition: dragging ? "none" : "transform 240ms ease" }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}