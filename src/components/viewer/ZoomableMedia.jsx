import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { peekSignedUrl, useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { cn } from "@/lib/utils";

const dist = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Pinch / double-tap zoom, pan, swipe sideways (RTL aware), swipe down to close, swipe up for info.
export default function ZoomableMedia({ item, originRect, onSwipe, onClose, onSwipeUp }) {
  const displayUrl = useSignedUrl(item.id, "display");
  const thumbUrl = peekSignedUrl(item.id, "thumb");
  const ph = hashToDataUrl(item.thumbhash);
  const [loaded, setLoaded] = useState(false);
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const [drag, setDrag] = useState({ dx: 0, dy: 0, active: false });
  const pointers = useRef(new Map());
  const g = useRef(null);
  const lastTap = useRef(0);
  const reduce = useReducedMotion();
  const ar = item.width && item.height ? item.width / item.height : 1;

  useEffect(() => {
    setLoaded(false);
    setT({ s: 1, x: 0, y: 0 });
  }, [item.id]);

  // Shared-element zoom: the photo grows out of its thumbnail (first photo only).
  const initial = useMemo(() => {
    if (!originRect || reduce) return false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const fw = Math.min(vw, vh * ar);
    return { x: originRect.left + originRect.width / 2 - vw / 2, y: originRect.top + originRect.height / 2 - vh / 2, scale: originRect.width / fw };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    g.current = pts.length === 2
      ? { type: "pinch", d0: dist(pts), s0: t.s }
      : { type: t.s > 1 ? "pan" : "swipe", sx: e.clientX, sy: e.clientY, ox: t.x, oy: t.y, moved: false };
  };
  const move = (e) => {
    if (!pointers.current.has(e.pointerId) || !g.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const G = g.current;
    if (G.type === "pinch") {
      const pts = [...pointers.current.values()];
      if (pts.length === 2) setT((p) => ({ ...p, s: clamp((G.s0 * dist(pts)) / G.d0, 1, 5) }));
      return;
    }
    const dx = e.clientX - G.sx;
    const dy = e.clientY - G.sy;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) G.moved = true;
    if (G.type === "pan") setT((p) => ({ ...p, x: G.ox + dx, y: G.oy + dy }));
    else setDrag({ dx, dy, active: true });
  };
  const up = (e) => {
    pointers.current.delete(e.pointerId);
    const G = g.current;
    if (!G) return;
    if (G.type === "pinch") {
      const rest = [...pointers.current.values()][0];
      g.current = rest ? { type: "pan", sx: rest.x, sy: rest.y, ox: t.x, oy: t.y, moved: true } : null;
      if (!rest) setT((p) => (p.s < 1.05 ? { s: 1, x: 0, y: 0 } : p));
      return;
    }
    g.current = null;
    const dx = e.clientX - G.sx;
    const dy = e.clientY - G.sy;
    setDrag({ dx: 0, dy: 0, active: false });
    if (!G.moved) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        setT((p) => (p.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }));
        lastTap.current = 0;
      } else lastTap.current = now;
      return;
    }
    if (G.type !== "swipe") return;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? "next" : "prev");
    else if (dy > 110) onClose();
    else if (dy < -80) onSwipeUp();
  };

  const box = { width: `min(100vw, ${ar * 100}dvh)`, aspectRatio: String(ar) };
  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center"
      initial={initial}
      animate={{ x: 0, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      {item.is_video ? (
        <video key={item.id} src={displayUrl || undefined} poster={thumbUrl || undefined} controls playsInline className="max-h-full max-w-full" />
      ) : (
        <div className="absolute inset-0 touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div
            className="h-full w-full flex items-center justify-center"
            style={{
              transform: `translate(${t.x + drag.dx}px, ${t.y + drag.dy}px) scale(${t.s})`,
              transition: drag.active || g.current ? "none" : "transform 180ms ease-out",
              opacity: drag.active ? Math.max(0.4, 1 - Math.abs(drag.dy) / 500) : 1,
            }}
          >
            <div className="relative max-h-full max-w-full" style={box}>
              {(thumbUrl || ph) && <img src={thumbUrl || ph} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />}
              {displayUrl && (
                <img
                  src={displayUrl}
                  alt={item.caption || ""}
                  draggable={false}
                  onLoad={() => setLoaded(true)}
                  className={cn("absolute inset-0 h-full w-full object-contain transition-opacity duration-200", loaded ? "opacity-100" : "opacity-0")}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}