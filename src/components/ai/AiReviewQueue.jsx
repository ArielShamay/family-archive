import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { aiPending } from "@/lib/ai-fns";
import AiSuggestionCard from "@/components/ai/AiSuggestionCard";
import MediaThumb from "@/components/media/MediaThumb";
import EmptyState from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";

export default function AiReviewQueue({ albumId }) {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["ai", "pending", albumId || "all"],
    queryFn: () => aiPending({ data: albumId ? { albumId } : {} }),
  });
  const [index, setIndex] = useState(0);
  const [removed, setRemoved] = useState(new Set());
  const refs = useRef([]);

  const items = (data?.items || []).filter((m) => !removed.has(m.id));
  const current = Math.min(index, Math.max(0, items.length - 1));

  const finish = useCallback((id) => {
    setRemoved((prev) => new Set(prev).add(id));
    qc.invalidateQueries({ queryKey: ["ai"] });
  }, [qc]);

  useEffect(() => {
    const onKey = (e) => {
      if (!items.length) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        setIndex((i) => Math.min(items.length - 1, i + 1));
        refs.current[Math.min(items.length - 1, current + 1)]?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
        refs.current[Math.max(0, current - 1)]?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items.length, current]);

  if (isPending) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 w-full rounded-lg" />)}
      </div>
    );
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={Sparkles}
        title="אין הצעות שמחכות לאישור"
        text="כשתפעילו ניתוח AI על אלבום, ההצעות יופיעו כאן לאישור, עריכה או דילוג."
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {items.length} הצעות מחכות. במקלדת: חצים למעלה ולמטה למעבר בין הצעות.
      </p>
      {items.map((item, i) => (
        <div
          key={item.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          onMouseEnter={() => setIndex(i)}
          className={`rounded-lg border bg-card p-3 transition-shadow ${i === current ? "ring-2 ring-primary" : ""}`}
        >
          <div className="flex gap-3">
            <MediaThumb item={item} className="h-20 w-20 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-muted-foreground">{item.album_name || "ללא אלבום"}</p>
              <AiSuggestionCard item={item} compact onDone={() => finish(item.id)} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}