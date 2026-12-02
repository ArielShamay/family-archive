import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, Loader2, Sparkles, Square } from "lucide-react";
import { toast } from "sonner";
import { aiAlbumState, aiAnalyzeBatch, aiSetEnabled } from "@/lib/ai-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export default function AiAlbumSheet({ open, onOpenChange, album, onRan }) {
  const { data, refetch } = useQuery({
    queryKey: ["ai", "album", album?.id],
    queryFn: () => aiAlbumState({ data: { albumId: album.id } }),
    enabled: !!album?.id && open,
  });
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [left, setLeft] = useState(null);
  const [capped, setCapped] = useState(false);
  const [toggling, setToggling] = useState(false);
  const stop = useRef(false);

  useEffect(() => {
    if (!open) {
      stop.current = false;
      setRunning(false);
      setDone(0);
      setLeft(null);
      setCapped(false);
    }
  }, [open]);

  const enabled = !!data?.enabled;
  const pending = left ?? data?.pending ?? 0;

  async function toggle(next) {
    setToggling(true);
    try {
      await aiSetEnabled({ data: { albumId: album.id, enabled: next } });
      await refetch();
    } finally {
      setToggling(false);
    }
  }

  async function run() {
    stop.current = false;
    setRunning(true);
    setDone(0);
    setCapped(false);
    try {
      for (let guard = 0; guard < 400; guard += 1) {
        if (stop.current) break;
        const res = await aiAnalyzeBatch({ data: { albumId: album.id, limit: 2 } });
        if (res.error) break;
        setDone((d) => d + res.analyzed.length);
        setLeft(res.remaining);
        if (res.capped) {
          setCapped(true);
          break;
        }
        if (!res.analyzed.length || res.remaining === 0) break;
      }
      toast("הניתוח הסתיים. ההצעות מחכות בתור האישורים.");
    } catch {
      toast.error("הניתוח נעצר בגלל תקלה. אפשר לנסות שוב.");
    } finally {
      setRunning(false);
      refetch();
      onRan?.();
    }
  }

  const total = data?.pending || 0;
  const progress = total ? Math.min(100, Math.round((done / total) * 100)) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading">
            <Sparkles className="h-5 w-5 text-primary" />
            ניתוח AI לתמונות
          </DialogTitle>
          <DialogDescription>
            הניתוח מציע כותרת, תיאור, שנת צילום משוערת, מקום, תגיות ושאלות למשפחה. שום דבר לא נכתב לתמונה בלי אישור שלכם.
          </DialogDescription>
        </DialogHeader>

        {!data ? (
          <div className="flex h-24 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-center justify-between gap-4 rounded-md border p-3">
              <span>
                <span className="block font-medium">ניתוח AI לאלבום הזה</span>
                <span className="block text-sm text-muted-foreground">כבוי כברירת מחדל כדי לחסוך קרדיטים</span>
              </span>
              <Switch checked={enabled} onCheckedChange={toggle} disabled={!data.canManage || toggling || running} aria-label="ניתוח AI לאלבום" />
            </label>

            <div className="rounded-md bg-secondary p-3 text-[15px] leading-relaxed">
              <p className="font-medium">ינותחו {pending} תמונות</p>
              <p className="text-muted-foreground">
                {data.creditsPerPhoto} קרדיט לכל תמונה. נוצלו {data.used} מתוך {data.cap} החודש ({data.left} נותרו).
              </p>
            </div>

            {running && (
              <div className="space-y-1">
                <Progress value={progress} />
                <p className="text-sm text-muted-foreground">נותחו {done} תמונות, נותרו {Math.max(0, pending)}</p>
              </div>
            )}

            {capped && (
              <p className="flex items-start gap-2 rounded-md border border-dashed p-3 text-sm">
                <CircleAlert className="mt-0.5 h-4 w-4 text-primary" />
                הגעתם למכסת הניתוח החודשית. אפשר להעלות אותה בהגדרות או לנסות שוב בחודש הבא.
              </p>
            )}

            {!data.canManage && (
              <p className="text-sm text-muted-foreground">רק מי שיצר את האלבום או מנהל יכול להפעיל את הניתוח.</p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button onClick={run} disabled={!enabled || !data.canManage || running || pending === 0} className="h-12 rounded-md px-5 text-[16px]">
                {running ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                נתח את התמונות באלבום
              </Button>
              {running && (
                <Button variant="outline" onClick={() => (stop.current = true)} className="h-12 rounded-md px-4 text-[16px]">
                  <Square className="h-4 w-4" />
                  עצירה
                </Button>
              )}
              <Button variant="ghost" asChild className="h-12 rounded-md px-4 text-[16px]">
                <Link to="/review" onClick={() => onOpenChange(false)}>תור האישורים</Link>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}