import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { Images } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { VisibilityLock } from "@/components/sharing/VisibilityInfo";
import { SPRING_GENTLE, rotationFor } from "@/lib/summer";
import { cn } from "@/lib/utils";

export function yearsRange(start, end) {
  if (!start) return "";
  const a = String(start).slice(0, 4);
  const b = end ? String(end).slice(0, 4) : a;
  return a === b ? a : `${a}–${b}`;
}

/**
 * meta comes from the server and is scoped to this viewer: the count only includes
 * photos they may see, and the cover is only set when they are allowed to open it.
 */
export default function AlbumCard({ album, meta, className }) {
  const url = useSignedUrl(meta?.cover_photo_id, "thumb");
  const ph = hashToDataUrl(meta?.cover_thumbhash);
  const [loaded, setLoaded] = useState(false);
  const visibility = album.effective_visibility || album.visibility;
  const locked = visibility !== "family";
  const count = meta?.count;
  const tilt = rotationFor(album.id);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const springConfig = { stiffness: SPRING_GENTLE.stiffness, damping: SPRING_GENTLE.damping, mass: SPRING_GENTLE.mass };
  const rotateX = useSpring(rx, springConfig);
  const rotateY = useSpring(ry, springConfig);

  function track(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    ry.set(px * 9);
    rx.set(-py * 9);
  }
  function reset() {
    rx.set(0);
    ry.set(0);
  }

  return (
    <motion.div
      className={cn("group relative", className)}
      style={{ rotate: tilt, rotateX, rotateY, transformPerspective: 900 }}
      whileHover={{ y: -7, scale: 1.015 }}
      transition={SPRING_GENTLE}
      onMouseMove={track}
      onMouseLeave={reset}
    >
      {/* photos peeking out from behind the polaroid */}
      <span
        aria-hidden
        className="absolute inset-x-4 top-1 h-full rounded-[16px] border border-black/5 bg-paper/90 shadow-sm transition-transform duration-300 group-hover:-rotate-6 group-hover:-translate-x-2"
      />
      <span
        aria-hidden
        className="absolute inset-x-4 top-1 h-full rounded-[16px] border border-black/5 bg-paper/80 shadow-sm transition-transform duration-300 group-hover:rotate-6 group-hover:translate-x-2"
      />

      <Link
        to="/albums/$albumId"
        params={{ albumId: album.id }}
        className="relative block rounded-[16px] border border-black/5 bg-paper p-2.5 pb-1 shadow-polaroid"
      >
        <span aria-hidden className="tape" />
        <div className="relative aspect-[4/3] overflow-hidden rounded-[10px] bg-secondary">
          {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          {url ? (
            <img
              src={url}
              alt={album.name}
              loading="lazy"
              decoding="async"
              onLoad={() => setLoaded(true)}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition duration-300 ease-out group-hover:scale-[1.04]",
                loaded ? "opacity-100 blur-0" : "opacity-0 blur-md",
              )}
            />
          ) : (
            !ph && (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                <Images className="h-10 w-10" />
              </div>
            )
          )}
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </div>

        <div className="px-1 pt-1.5 pb-2.5 text-center">
          <h3 className="truncate font-hand text-[27px] leading-tight text-ink">{album.name}</h3>
          <p className="text-[13px] text-muted-foreground">
            {[yearsRange(album.date_start, album.date_end), count == null ? null : `${count} תמונות`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </Link>

      {locked && (
        <VisibilityLock
          visibility={visibility}
          emails={album.effective_viewers || album.allowed_emails}
          title={album.name}
          tone="card"
          className="absolute left-1.5 top-4 z-10 h-8 w-8 justify-center"
        />
      )}
    </motion.div>
  );
}