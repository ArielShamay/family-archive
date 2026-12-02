import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { addFaceTag, deleteFaceTag, getMediaTags, listPeople } from "@/lib/people-fns";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import PersonFormDialog from "@/components/people/PersonFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BOX = 22;

// Tap a face on the photo, then pick who it is. No automatic face recognition.
export default function TagDialog({ open, item, onClose }) {
  const url = useSignedUrl(item?.id, "display");
  const ph = hashToDataUrl(item?.thumbhash);
  const box = useRef(null);
  const [pending, setPending] = useState(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ["tags", item?.id],
    queryFn: () => getMediaTags({ data: { mediaIds: [item.id] } }),
    enabled: open && !!item?.id,
  });
  const { data: people = [], refetch: refetchPeople } = useQuery({
    queryKey: ["people", "list"],
    queryFn: () => listPeople(),
    enabled: open,
    staleTime: 60 * 1000,
  });

  const tags = data?.tags?.[item?.id] || [];
  const suggestions = data?.suggestions || [];
  const list = useMemo(() => {
    const text = q.trim().toLowerCase();
    const base = text ? people.filter((p) => p.name.toLowerCase().includes(text)) : people;
    const rank = new Map(suggestions.map((s, i) => [s.id, i]));
    return [...base].sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99)).slice(0, 40);
  }, [people, q, suggestions]);

  if (!open || !item) return null;

  function place(e) {
    const r = box.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    setPending({ x: Math.max(0, Math.min(100 - BOX, x - BOX / 2)), y: Math.max(0, Math.min(100 - BOX, y - BOX / 2)), w: BOX, h: BOX });
    setQ("");
  }

  async function assign(person) {
    setBusy(true);
    try {
      await addFaceTag({ data: { mediaId: item.id, personId: person.id, ...pending } });
      setPending(null);
      await refetch();
      toast(`${person.name} תויג/ה בתמונה`);
    } catch {
      toast.error("לא הצלחתי לתייג");
    } finally {
      setBusy(false);
    }
  }

  async function remove(tag) {
    setBusy(true);
    try {
      await deleteFaceTag({ data: { id: tag.id } });
      await refetch();
    } catch {
      toast.error("רק מי שתייג יכול להסיר את התיוג");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white">
      <header className="flex items-center gap-2 px-3 pt-[env(safe-area-inset-top)]">
        <button type="button" onClick={onClose} className="flex h-14 items-center gap-2 px-2 text-white/90" aria-label="סגירה">
          <X className="h-5 w-5" />
          סגירה
        </button>
        <span className="flex-1 text-center font-medium">תייגו אנשים</span>
        <span className="w-16" />
      </header>

      <div className="flex flex-1 items-center justify-center overflow-hidden p-3">
        <div ref={box} onClick={place} className="relative max-h-full max-w-full cursor-crosshair select-none">
          {url ? (
            <img src={url} alt="" className="max-h-[70vh] max-w-full object-contain" draggable={false} />
          ) : ph ? (
            <img src={ph} alt="" className="max-h-[70vh] max-w-full object-contain" />
          ) : (
            <div className="h-64 w-64 animate-pulse rounded-md bg-white/10" />
          )}
          {tags.map((t) => (
            <span
              key={t.id}
              style={{ left: `${t.x}%`, top: `${t.y}%`, width: `${t.w}%`, height: `${t.h}%` }}
              className="absolute rounded border-2 border-primary bg-primary/15"
            >
              <span className="absolute -top-6 right-0 whitespace-nowrap rounded bg-primary px-1.5 py-0.5 text-[12px] text-primary-foreground">{t.name}</span>
              {t.canDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(t);
                  }}
                  className="absolute -bottom-2 -left-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white"
                  aria-label={`הסרת התיוג של ${t.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
          {pending && (
            <span
              style={{ left: `${pending.x}%`, top: `${pending.y}%`, width: `${pending.w}%`, height: `${pending.h}%` }}
              className="absolute animate-pulse rounded border-2 border-dashed border-white"
            />
          )}
        </div>
      </div>

      <div className="max-h-[45vh] overflow-y-auto rounded-t-lg bg-background p-3 text-foreground">
        {isLoading ? (
          <div className="flex h-16 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : !pending ? (
          <p className="py-3 text-center text-[15px] text-muted-foreground">
            {tags.length ? "אפשר להוסיף עוד תיוג, או להסיר תיוג קיים." : "הקישו על הפנים בתמונה כדי לתייג."}
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2 pb-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="מי זה?" className="h-11 pr-9 text-[16px]" autoFocus />
              </div>
              <Button variant="outline" className="h-11 rounded-md px-3" onClick={() => setCreating(true)} aria-label="אדם חדש">
                <UserPlus className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {list.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => assign(p)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-right hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm text-accent-foreground">{(p.first_name || "?").slice(0, 1)}</span>
                  <span className="flex-1 text-[16px]">{p.name}</span>
                  {suggestions.some((s) => s.id === p.id) && <span className="text-[12px] text-muted-foreground">תויג באלבום</span>}
                </button>
              ))}
              {!list.length && <p className="p-3 text-[15px] text-muted-foreground">לא נמצאו אנשים. אפשר להוסיף אחד חדש.</p>}
            </div>
          </>
        )}
      </div>

      <PersonFormDialog
        open={creating}
        onOpenChange={setCreating}
        initialName={q}
        onSaved={async (person) => {
          setCreating(false);
          await refetchPeople();
          if (person && pending) await assign(person);
        }}
      />
    </div>,
    document.body,
  );
}