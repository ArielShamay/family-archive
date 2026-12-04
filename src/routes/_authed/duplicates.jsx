import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Copy, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useAllAlbums, useFamily } from "@/lib/queries";
import { groupInWorker, scanDuplicates } from "@/lib/duplicateScan";
import { suggestKeep } from "@/lib/duplicates";
import { mergeAndTrashDuplicates, requestDuplicateRemoval } from "@/lib/server-fns";
import DuplicateGroup from "@/components/duplicates/DuplicateGroup";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authed/duplicates")({
  validateSearch: (search) => ({
    album: typeof search.album === "string" && search.album ? search.album : undefined,
    all: search.all === "1" ? "1" : undefined,
  }),
  component: DuplicatesPage,
  head: () => ({ meta: [{ title: "חיפוש כפילויות · הארכיון המשפחתי" }] }),
});

function DuplicatesPage() {
  const { album: albumId } = Route.useSearch();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: albums } = useAllAlbums();
  const { data: family } = useFamily();
  const [phase, setPhase] = useState("loading");
  const [progress, setProgress] = useState({ loaded: 0, total: 0 });
  const [items, setItems] = useState(() => new Map());
  const [groups, setGroups] = useState([]);
  const [keeps, setKeeps] = useState({});
  const [busy, setBusy] = useState(null);
  const [cleaning, setCleaning] = useState(false);
  const [run, setRun] = useState(0);
  const [includeSubs, setIncludeSubs] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setPhase("loading");
      setGroups([]);
      setKeeps({});
      setProgress({ loaded: 0, total: 0 });
      try {
        const { items: found } = await scanDuplicates({
          albumId,
          includeSubs,
          onProgress: (p) => alive && setProgress(p),
        });
        if (!alive) return;
        const map = new Map(found.map((m) => [m.id, m]));
        setItems(map);
        setPhase("grouping");
        const raw = await groupInWorker(found, (p) => alive && setProgress({ loaded: p.done, total: p.total }));
        if (!alive) return;
        const dismissals = (await base44.entities.DuplicateDismissal.list({ limit: 500 })).items;
        const skip = new Set(dismissals.map((d) => d.key));
        const next = raw.filter((g) => !skip.has(g.key));
        const defaults = {};
        for (const g of next) defaults[g.key] = suggestKeep(g.ids.map((id) => map.get(id)).filter(Boolean));
        if (!alive) return;
        setKeeps(defaults);
        setGroups(next);
        setPhase("ready");
      } catch {
        if (alive) setPhase("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [albumId, includeSubs, run]);

  const isAdmin = user?.role === "admin";
  const mine = (m) => !!m && ((m.uploader_id || m.created_by_id) === user?.id || isAdmin);
  const canTrash = (g) => g.ids.every((id) => mine(items.get(id)));

  const decorate = (g) =>
    g.ids
      .map((id) => items.get(id))
      .filter(Boolean)
      .map((m) => ({
        ...m,
        albumName: albums?.find((a) => a.id === m.album_id)?.name,
        uploaderName: family?.find((f) => f.id === (m.uploader_id || m.created_by_id))?.name,
      }));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["albums"] });
    qc.invalidateQueries({ queryKey: ["media"] });
    qc.invalidateQueries({ queryKey: ["map"] });
  };
  const drop = (key) => setGroups((prev) => prev.filter((g) => g.key !== key));

  async function trashGroup(group) {
    const keepId = keeps[group.key];
    const removeIds = group.ids.filter((id) => id !== keepId);
    if (!keepId || !removeIds.length) return;
    setBusy(group.key);
    try {
      const res = await mergeAndTrashDuplicates({ data: { keepId, removeIds } });
      toast(`${res.trashed} עותקים הועברו לסל המחזור. אפשר לשחזר משם.`);
      drop(group.key);
      refresh();
    } catch {
      toast.error("ההעברה לסל נכשלה");
    } finally {
      setBusy(null);
    }
  }

  async function askUploader(group) {
    const keepId = keeps[group.key];
    const removeIds = group.ids.filter((id) => id !== keepId);
    setBusy(group.key);
    try {
      await requestDuplicateRemoval({ data: { keepId, removeIds } });
      toast("הבקשה נשלחה למי שהעלה את התמונה");
    } catch {
      toast.error("שליחת הבקשה נכשלה");
    } finally {
      setBusy(null);
    }
  }

  async function dismiss(group) {
    setBusy(group.key);
    try {
      await base44.entities.DuplicateDismissal.create({ key: group.key, item_ids: group.ids });
      drop(group.key);
      toast("לא יוצג שוב");
    } catch {
      toast.error("לא הצלחנו לשמור את ההחלטה");
    } finally {
      setBusy(null);
    }
  }

  async function cleanExact() {
    const exact = groups.filter((g) => g.kind === "exact" && canTrash(g));
    if (!exact.length) return toast("אין כפילויות מדויקות שאפשר לנקות");
    setCleaning(true);
    let removed = 0;
    for (const g of exact) {
      const keepId = keeps[g.key];
      try {
        const res = await mergeAndTrashDuplicates({ data: { keepId, removeIds: g.ids.filter((id) => id !== keepId) } });
        removed += res.trashed;
        drop(g.key);
      } catch {
        /* one stubborn group must not stop the rest */
      }
    }
    setCleaning(false);
    refresh();
    toast(`${removed} כפילויות מדויקות הועברו לסל המחזור`);
  }

  const exactCount = groups.filter((g) => g.kind === "exact").length;
  const pct = progress.total ? Math.round((progress.loaded / progress.total) * 100) : 0;

  return (
    <div className="max-w-3xl space-y-5 py-5">
      <div className="flex items-center gap-2">
        <Link to="/" className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-secondary" aria-label="חזרה">
          <ArrowRight className="h-5 w-5" />
        </Link>
        <h1 className="font-heading text-[32px] font-bold">חיפוש כפילויות</h1>
      </div>
      <p className="text-muted-foreground">
        {albumId ? "סורק את האלבום הזה." : "סורק את כל התמונות שאתם יכולים לראות."} הסריקה רצה בדפדפן, בלי לשלוח תמונות
        לשום מקום.
      </p>
      {albumId && (
        <label className="flex min-h-12 items-center gap-2 rounded-md border bg-card px-3">
          <Switch checked={includeSubs} onCheckedChange={setIncludeSubs} />
          <span className="text-[15px]">כולל תתי-אלבומים</span>
        </label>
      )}

      {(phase === "loading" || phase === "grouping") && (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <p className="flex items-center gap-2 font-medium">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            {phase === "loading"
              ? `נסרקו ${progress.loaded.toLocaleString("en-US")} מתוך ${progress.total.toLocaleString("en-US")}`
              : "משווה בין התמונות…"}
          </p>
          <Progress value={pct} className="h-2" />
        </div>
      )}

      {phase === "error" && (
        <EmptyState
          icon={Copy}
          title="הסריקה לא הושלמה"
          text="משהו נעצר בדרך. אפשר לנסות שוב."
          actionLabel="סריקה מחדש"
          onAction={() => setRun((n) => n + 1)}
        />
      )}

      {phase === "ready" && !groups.length && (
        <EmptyState
          icon={Sparkles}
          title="לא נמצאו כפילויות"
          text="כל התמונה במקומה. אם תוסיפו עותק בגודל אחר, הוא יופיע כאן."
          actionLabel="סריקה מחדש"
          onAction={() => setRun((n) => n + 1)}
        />
      )}

      {phase === "ready" && groups.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-4">
            <p className="font-medium">{groups.length} קבוצות נמצאו · {exactCount} כפילויות מדויקות</p>
            {exactCount > 0 && (
              <Button className="h-11 rounded-md" onClick={cleanExact} disabled={cleaning}>
                {cleaning ? "מנקה…" : "נקה את כל הכפילויות המדויקות"}
              </Button>
            )}
          </div>
          <div className="space-y-4">
            {groups.map((g) => (
              <DuplicateGroup
                key={g.key}
                group={g}
                items={decorate(g)}
                keepId={keeps[g.key]}
                canTrash={canTrash(g)}
                busy={busy === g.key}
                onKeep={(id) => setKeeps((prev) => ({ ...prev, [g.key]: id }))}
                onTrash={() => trashGroup(g)}
                onDismiss={() => dismiss(g)}
                onRequest={() => askUploader(g)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}