import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown, Pause, Play, RotateCcw, Upload, X } from "lucide-react";
import {
  dismissUploads, pauseUploads, readPending, resumeUploads, retryAllFailed, retryTask, setMinimized, uploadStore,
} from "@/lib/uploadQueue";
import ResumeUploadsCard from "@/components/upload/ResumeUploadsCard";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";

const STATUS = {
  waiting: "ממתין", hashing: "בודק כפילויות", ready: "בתור", processing: "מכין", uploading: "מעלה",
  done: "הועלה", duplicate: "כפולה, דולגה", failed: "נכשל", too_large: "גדול מדי",
};
const FINISHED = ["done", "duplicate", "failed", "too_large"];

export default function UploadPanel() {
  const s = useSyncExternalStore(uploadStore.subscribe, uploadStore.get, uploadStore.get);
  const [pending, setPending] = useState(null);
  useEffect(() => setPending(readPending()), []);

  const tasks = s.tasks;
  if (!tasks.length) return pending?.files?.length ? <ResumeUploadsCard pending={pending} onDone={() => setPending(null)} /> : null;

  const finished = tasks.filter((t) => FINISHED.includes(t.status)).length;
  const failed = tasks.filter((t) => t.status === "failed");
  const pct = Math.round((finished / tasks.length) * 100);

  if (s.minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed z-40 bottom-20 lg:bottom-6 left-4 lg:left-6 h-12 px-4 rounded-full bg-card border shadow-float flex items-center gap-2 font-medium"
      >
        <Upload className="h-5 w-5 text-primary" />
        {finished} מתוך {tasks.length}
      </button>
    );
  }

  const shown = [...failed, ...tasks.filter((t) => t.status !== "failed")].slice(0, 300);
  return (
    <div className="fixed z-40 bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 sm:w-[400px] rounded-lg border bg-card shadow-float">
      <div className="flex items-center gap-2 p-4 pb-2">
        <h2 className="flex-1 font-heading font-bold text-lg">{s.active ? "מעלה תמונות" : "ההעלאה הסתיימה"}</h2>
        <button type="button" onClick={() => setMinimized(true)} className="h-12 px-2 flex items-center gap-1 rounded-md hover:bg-secondary text-sm">
          <ChevronDown className="h-5 w-5" />הקטנה
        </button>
        {!s.active && (
          <button type="button" onClick={dismissUploads} className="h-12 px-2 flex items-center gap-1 rounded-md hover:bg-secondary text-sm">
            <X className="h-5 w-5" />סגירה
          </button>
        )}
      </div>
      <div className="px-4 space-y-2">
        <Progress value={pct} className="h-2.5" />
        <div className="flex items-center justify-between text-[15px]">
          <span className="font-medium">{finished} מתוך {tasks.length}</span>
          {s.active && (
            <Button variant="outline" className="h-10 rounded-md" onClick={s.paused ? resumeUploads : pauseUploads}>
              {s.paused ? <><Play className="h-4 w-4" />המשך</> : <><Pause className="h-4 w-4" />השהיה</>}
            </Button>
          )}
        </div>
        {s.active && !s.paused && (
          <p className="text-sm rounded-md bg-accent text-accent-foreground px-3 py-2">נא להשאיר את המסך פתוח עד לסיום ההעלאה</p>
        )}
        {failed.length > 0 && (
          <Button variant="outline" className="h-11 w-full rounded-md" onClick={retryAllFailed}>
            <RotateCcw className="h-4 w-4" />נסה שוב את כל מה שנכשל ({failed.length})
          </Button>
        )}
      </div>
      <ul className="mt-2 max-h-48 overflow-y-auto px-4 pb-3 text-sm divide-y">
        {shown.map((t) => (
          <li key={t.id} className="flex items-center gap-2 py-2">
            <span className="flex-1 truncate" dir="ltr">{t.name}</span>
            <span className={t.status === "failed" || t.status === "too_large" ? "text-destructive" : "text-muted-foreground"}>
              {t.error && t.status === "too_large" ? t.error : STATUS[t.status]}
            </span>
            {t.status === "failed" && (
              <button type="button" onClick={() => retryTask(t.id)} className="h-9 px-2 rounded-md text-primary font-medium hover:bg-secondary">נסה שוב</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}