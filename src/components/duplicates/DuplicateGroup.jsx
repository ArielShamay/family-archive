import { BellRing, Trash2, X } from "lucide-react";
import DuplicateItem from "@/components/duplicates/DuplicateItem";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function DuplicateGroup({ group, items, keepId, canTrash, busy, onKeep, onTrash, onDismiss, onRequest }) {
  const exact = group.kind === "exact";
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <header className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-medium",
            exact ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground",
          )}
        >
          {exact ? "כפילות" : "דומות"}
        </span>
        <span className="text-sm text-muted-foreground">
          {items.length} עותקים{exact ? "" : ` · הבדל קטן בין התמונות`}
        </span>
      </header>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
        {items.map((item) => (
          <DuplicateItem
            key={item.id}
            item={item}
            kept={item.id === keepId}
            albumName={item.albumName}
            uploaderName={item.uploaderName}
            onKeep={onKeep}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {canTrash ? (
          <Button className="h-11 rounded-md" onClick={onTrash} disabled={busy}>
            <Trash2 className="h-4 w-4" />
            {busy ? "מעביר לסל..." : "השאר את המסומנת והעבר את השאר לסל"}
          </Button>
        ) : (
          <Button className="h-11 rounded-md" onClick={onRequest} disabled={busy}>
            <BellRing className="h-4 w-4" />
            בקש מהמעלה
          </Button>
        )}
        <Button variant="outline" className="h-11 rounded-md" onClick={onDismiss} disabled={busy}>
          <X className="h-4 w-4" />
          לא כפילות
        </Button>
      </div>
    </section>
  );
}