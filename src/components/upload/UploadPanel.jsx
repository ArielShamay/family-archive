import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Pause, Play, RotateCcw, Upload, X } from "lucide-react";
import {
  dismissUploads, pauseUploads, readPending, resumeUploads, retryAllFailed, retryTask, setMinimized, uploadStore,
} from "@/lib/uploadQueue";
import ResumeUploadsCard from "@/components/upload/ResumeUploadsCard";
import { Button } from "@/components/ui/button";

const STATUS = {
  waiting: "ממתין", hashing: "בודק כפילויות", ready: "בתור", processing: "מכין", uploading: "מעלה",
  done: "הועלה", duplicate: "כפולה, דולגה", failed: "נכשל", too_large: "גדול מדי",
};
const FINISHED = ["done", "duplicate", "failed", "too_large"];

export default function UploadPanel() {
  const s = useSyncExternalStore(uploadStore.subscribe, uploadStore.get, uploadStore.get);
  const [pending, setPending] = useState(null);
  const celebrated = useRef(false);
  useEffect(() => setPending(readPending()), []);

  const tasks = s.tasks;
  const finished = tasks.filter((t) => FINISHED.includes(t.status)).length;
  const failed = tasks.filter((t) => t.status === "failed");
  const pct = tasks.length ? Math.round((finished / tasks.length) * 100) : 0;
  const complete = tasks.length > 0 && !s.active && pct === 100;

  // Summer confetti once, when the last photo lands.
  useEffect(() => {
    if (!complete) {
      if (s.active) celebrated.current = false;
      return;
    }
    if (celebrated.current) return;
    celebrated.current = true;
    import("canvas-confetti")
      .then(({ default: confetti }) =>
        confetti({
          particleCount: 90,
          spread: 72,
          startVelocity: 34,
          origin: { y: 0.85 },
          colors: ["#FFB62E", "#FF6B57", "#F2546B", "#13A8B8", "#8FD3F4"],
          disableForReducedMotion: true,
        }),
      )
      .catch(() => {});
  }, [complete, s.active]);

  if (!tasks.length) return pending?.files?.length ? <ResumeUploadsCard pending={pending} onDone={() => setPending(null)} /> : null;

  if (s.minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="glass fixed bottom-[calc(var(--tabs-h)+12px)] left-4 z-40 flex h-12 items-center gap-2 rounded-full px-4 font-medium shadow-glass lg:bottom-6 lg:left-6"
      >
        <Upload className="h-5 w-5 text-coral" />
        {finished} מתוך {tasks.length}
      </button>
    );
  }

  const shown = [...failed, ...tasks.filter((t) => t.status !== "failed")].slice(0, 300);

  return (
    <div className="glass fixed inset-x-3 bottom-[calc(var(--tabs-h)+12px)] z-40 rounded-3xl p-4 shadow-glass sm:inset-x-auto sm:left-6 sm:w-[400px] lg:bottom-6">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-display text-[19px] font-semibold">
          {s.active ? "מעלה תמונות" : complete ? "יש! הזיכרונות נוספו" : "ההעלאה הסתיימה"}
        </h2>
        <button type="button" onClick={() => setMinimized(true)} className="flex h-11 items-center gap-1 rounded-full px-2 text-sm text-muted-foreground hover:bg-accent">
          <ChevronDown className="h-5 w-5" />הקטנה
        </button>
        {!s.active && (
          <button type="button" onClick={dismissUploads} className="flex h-11 items-center gap-1 rounded-full px-2 text-sm text-muted-foreground hover:bg-accent">
            <X className="h-5 w-5" />סגירה
          </button>
        )}
      </div>

      <div className="mt-2">
        <div className="relative h-3 overflow-hidden rounded-full bg-secondary">
          <div
            className="relative h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${Math.max(pct, 4)}%` }}
          >
            <span className="absolute inset-0 rounded-full bg-white/25 mix-blend-overlay" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="font-display text-[28px] leading-none text-ink">{pct}%</span>
          <span className="text-[15px] text-muted-foreground">{finished} מתוך {tasks.length}</span>
        </div>
      </div>

      {s.active && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">נא להשאיר את המסך פתוח עד לסיום ההעלאה</p>
          <Button variant="outline" className="h-10 shrink-0 rounded-full" onClick={s.paused ? resumeUploads : pauseUploads}>
            {s.paused ? <><Play className="h-4 w-4" />המשך</> : <><Pause className="h-4 w-4" />השהיה</>}
          </Button>
        </div>
      )}
      {failed.length > 0 && (
        <Button variant="outline" className="mt-3 h-11 w-full rounded-full" onClick={retryAllFailed}>
          <RotateCcw className="h-4 w-4" />נסה שוב את כל מה שנכשל ({failed.length})
        </Button>
      )}

      <ul className="no-scrollbar mt-2 max-h-48 divide-y divide-border/60 overflow-y-auto text-sm">
        {shown.map((t) => (
          <li key={t.id} className="flex items-center gap-2 py-2">
            <span className="flex-1 truncate" dir="ltr">{t.name}</span>
            <span className={t.status === "failed" || t.status === "too_large" ? "text-destructive" : "text-muted-foreground"}>
              {t.error && t.status === "too_large" ? t.error : STATUS[t.status]}
            </span>
            {t.status === "failed" && (
              <button type="button" onClick={() => retryTask(t.id)} className="h-9 rounded-full px-2 font-medium text-primary hover:bg-secondary">נסה שוב</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}