import { Check } from "lucide-react";
import MediaThumb from "@/components/media/MediaThumb";
import { dayDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const mb = (bytes) => (bytes ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : "");

export default function DuplicateItem({ item, kept, albumName, uploaderName, onKeep }) {
  const resolution = item.width && item.height ? `${item.width}×${item.height}` : "—";
  return (
    <button
      type="button"
      onClick={() => onKeep(item.id)}
      className={cn(
        "w-44 shrink-0 overflow-hidden rounded-md border text-right transition-colors duration-150",
        kept ? "border-primary bg-accent" : "bg-card hover:bg-secondary",
      )}
    >
      <MediaThumb item={item} className="aspect-square w-full" />
      <div className="space-y-0.5 p-2 text-sm">
        <div className="flex items-center gap-1 font-medium">
          {kept && <Check className="h-4 w-4 text-primary" />}
          <span>{kept ? "נשארת" : "להשאיר?"}</span>
        </div>
        <div className="text-muted-foreground">{resolution} · {mb(item.size_bytes)}</div>
        <div className="truncate text-muted-foreground">{dayDate(item.taken_at)}</div>
        <div className="truncate text-muted-foreground">{albumName || "—"}</div>
        <div className="truncate text-muted-foreground">{uploaderName || "בן משפחה"}</div>
      </div>
    </button>
  );
}