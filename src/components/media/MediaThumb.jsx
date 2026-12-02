import { useState } from "react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { cn } from "@/lib/utils";

// Blurred placeholder first, then the real thumbnail fades in.
export default function MediaThumb({ item, className }) {
  const url = useSignedUrl(item?.id, "thumb");
  const ph = hashToDataUrl(item?.thumbhash);
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={cn("relative block overflow-hidden bg-secondary", className)}>
      {ph && <img src={ph} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {url && (
        <img
          src={url}
          alt={item?.caption || item?.ai_title || ""}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-200", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
    </span>
  );
}