import { useEffect, useRef } from "react";

// The system back button (Android) and the browser's back both close an open sheet or dialog
// before they leave the screen. One history entry stands for "something is open": the first
// overlay pushes it, the last one to close removes it, and a popstate while it exists only
// closes the top overlay — the URL never changes.
let closers = [];
let pushed = 0;
// The address the entry belongs to: after a real navigation the entry is left alone.
let pushedHref = "";
let pendingPop = null;
let listening = false;

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("popstate", () => {
    if (!pushed) return;
    // The browser consumed our entry: close what was open, do not go back a route.
    pushed = 0;
    pushedHref = "";
    const close = closers.pop();
    if (close) close();
  });
}

function schedulePop() {
  if (pushed !== 1 || closers.length) return;
  if (pendingPop) clearTimeout(pendingPop);
  // Deferred: closing one sheet to open another must not lose the new one's entry.
  pendingPop = setTimeout(() => {
    pendingPop = null;
    if (pushed !== 1 || closers.length) return;
    pushed = 0;
    // Closing a sheet must never undo a navigation that happened meanwhile.
    if (window.location.href === pushedHref) window.history.back();
    pushedHref = "";
  }, 90);
}

/** Closes an open overlay when the back button is pressed. `open` may be undefined (uncontrolled). */
export function useBackClose(open, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;
    listen();
    if (pendingPop) {
      clearTimeout(pendingPop);
      pendingPop = null;
    }
    if (pushed === 0) {
      window.history.pushState({ ...window.history.state, overlay: true }, "");
      pushed = 1;
      pushedHref = window.location.href;
    }
    const close = () => closeRef.current?.();
    closers.push(close);
    return () => {
      const at = closers.indexOf(close);
      if (at >= 0) closers.splice(at, 1);
      schedulePop();
    };
  }, [open]);
}