import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAllAlbums } from "@/lib/queries";
import { exportArchive } from "@/lib/export-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const ALL = "__all";

export default function ExportCard() {
  const { data: albums = [] } = useAllAlbums();
  const [albumId, setAlbumId] = useState(ALL);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ part: 0, files: 0, total: 0 });

  function save(url, part) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `family-archive-part-${part}.zip`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function run() {
    setBusy(true);
    setProgress({ part: 0, files: 0, total: 0 });
    try {
      let part = 1;
      let more = true;
      let files = 0;
      while (more && part <= 20) {
        const res = await exportArchive({ data: { albumId: albumId === ALL ? undefined : albumId, part } });
        save(res.url, part);
        files += res.files;
        setProgress({ part, files, total: res.total });
        more = res.has_more;
        part += 1;
        if (part > 1) await new Promise((r) => setTimeout(r, 1200));
      }
      toast(`הייצוא מוכן: ${files} קבצים. פרטי התמונות בקובץ metadata.json`);
    } catch {
      toast.error("הייצוא נכשל. אפשר לנסות אלבום אחד בכל פעם.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
        <Download className="h-5 w-5 text-primary" />
        ייצוא
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        מוריד קובץ ZIP עם הקבצים המקוריים שמותר לכם לראות, וקובץ metadata עם כל האלבומים, המקומות, התאריכים, הכיתובים והסיפורים. שום דבר לא נשאר נעול בפלטפורמה.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select value={albumId} onValueChange={setAlbumId} dir="rtl">
          <SelectTrigger className="h-12 min-w-48 rounded-md text-[16px]" aria-label="מה לייצא">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל הארכיון</SelectItem>
            {albums.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={run} disabled={busy} className="h-12 rounded-md px-5 text-[16px]">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
          יצירת קובץ ZIP
        </Button>
      </div>
      {busy && (
        <div className="mt-3 space-y-1">
          <Progress value={progress.total ? Math.min(100, Math.round((progress.files / progress.total) * 100)) : 5} />
          <p className="text-sm text-muted-foreground">
            חלק {progress.part} · {progress.files} מתוך {progress.total} קבצים. אפשר להמשיך להשתמש באפליקציה.
          </p>
        </div>
      )}
    </section>
  );
}