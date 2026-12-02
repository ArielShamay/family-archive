import { useRef, useState } from "react";
import { Check, Play } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { VisibilityLock } from "@/components/sharing/VisibilityInfo";
import { cn } from "@/lib/utils";

export default function PhotoTile({ item, style, selected, selecting, onOpen, onToggle, onLongPress }) {
  const url = useSignedUrl(item.id, "thumb");
  const ph = hashToDataUrl(item.thumbhash);
  const [loaded, setLoaded] = useState(false);
  const timer = useRef(null);
  const start = useRef(null);
  const longFired = useRef(false);

  const down = (e) => {
    if (e.pointerType !== "touch") return;
    longFired.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => {
      longFired.current = true;
      navigator.vibrate?.(15);
      onLongPress(item);
    }, 450);
  };
  const move = (e) => {
    if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clearTimeout(timer.current);
  };
  const up = () => {
    clearTimeout(timer.current);
    start.current = null;
  };
  const click = (e) => {
    if (longFired.current) return (longFired.current = false);
    if (selecting) onToggle(item);
    else onOpen(item, e.currentTarget.getBoundingClientRect());
  };
  const restricted = item.effective_visibility !== "family";

  return (
    <div style={style} className="group absolute select-none [-webkit-touch-callout:none]">
      <button
        type="button"
        onClick={click}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={item.caption || item.ai_title || item.original_name || "תמונה"}
        className="absolute inset-0 overflow-hidden bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
      >
        {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
        {url && (
          <img
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded(true)}
            className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-200", loaded ? "opacity-100" : "opacity-0")}
          />
        )}
        {item.is_video && (
          <span className="absolute bottom-1.5 left-1.5 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center">
            <Play className="h-4 w-4 fill-current" />
          </span>
        )}
        {selected && <span className="absolute inset-0 ring-4 ring-inset ring-primary bg-primary/15" />}
      </button>
      {restricted && (
        <VisibilityLock
          visibility={item.effective_visibility}
          emails={item.effective_viewers}
          title={item.caption || item.original_name || "תמונה"}
          tone="dark"
          className="absolute bottom-1.5 right-1.5 z-10 h-6 w-6 justify-center [&_svg]:h-3.5 [&_svg]:w-3.5"
        />
      )}
      <button
        type="button"
        onClick={() => onToggle(item)}
        aria-label={selected ? "ביטול בחירה" : "בחירה"}
        className={cn(
          "absolute top-1.5 right-1.5 h-8 w-8 rounded-full border-2 flex items-center justify-center transition-opacity duration-150",
          selected ? "bg-primary border-primary text-primary-foreground opacity-100" : "border-white bg-black/30 text-transparent",
          selecting || selected ? "opacity-100" : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100",
        )}
      >
        <Check className="h-4 w-4" />
      </button>
    </div>
  );
}