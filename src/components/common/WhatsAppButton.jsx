import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";

// The WhatsApp assistant link. WhatsApp is the second front door to the archive.
export default function WhatsAppButton({ className = "", compact = false }) {
  const [href, setHref] = useState(null);

  useEffect(() => {
    try {
      setHref(base44.agents.getWhatsAppConnectURL("archive_helper"));
    } catch {
      setHref(null);
    }
  }, []);

  const base = "inline-flex items-center justify-center gap-2 rounded-md bg-[#25D366] text-white font-medium hover:opacity-95 transition-opacity";
  const size = compact ? "h-11 px-4 text-[15px]" : "h-12 px-5 text-[16px]";

  if (!href) {
    return (
      <span className={`${base} ${size} ${className} opacity-60`} aria-disabled="true" title="העוזר עדיין לא חובר לוואטסאפ">
        <MessageCircle className="h-5 w-5" />
        שלח בוואטסאפ
      </span>
    );
  }

  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${base} ${size} ${className}`}>
      <MessageCircle className="h-5 w-5" />
      שלח בוואטסאפ
    </a>
  );
}