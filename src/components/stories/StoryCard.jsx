import { useEffect, useRef, useState } from "react";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { deleteStory, updateStory } from "@/lib/story-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function StoryCard({ story, onChanged }) {
  const [url, setUrl] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(story.duration_seconds || 0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(story.title || "");
  const [transcript, setTranscript] = useState(story.transcript || "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const audio = useRef(null);

  useEffect(() => {
    if (!story.audio_file_uri) return;
    let alive = true;
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: story.audio_file_uri, expires_in: 3600 })
      .then((r) => alive && setUrl(r.signed_url))
      .catch(() => alive && setUrl(null));
    return () => {
      alive = false;
    };
  }, [story.audio_file_uri]);

  function toggle() {
    const el = audio.current;
    if (!el) return;
    if (playing) el.pause();
    else el.play().catch(() => toast.error("לא הצלחתי לנגן את ההקלטה"));
    setPlaying(!playing);
  }

  async function save() {
    setBusy(true);
    try {
      const res = await updateStory({ data: { id: story.id, title: title.trim() || story.title, transcript } });
      Object.assign(story, res.story);
      setEditing(false);
      onChanged?.();
      toast("הסיפור עודכן");
    } catch {
      toast.error("לא הצלחתי לעדכן");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    try {
      await deleteStory({ data: { id: story.id } });
      onChanged?.();
      toast("הסיפור נמחק");
    } catch {
      toast.error("לא הצלחתי למחוק");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  const body = story.text || story.transcript || "";
  const shown = open ? body : body.slice(0, 220);

  return (
    <article className="rounded-lg border bg-card p-4">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading font-bold text-[17px] leading-snug">{story.title}</h3>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {story.narrator_name || story.created_by || "בן משפחה"}
            {story.duration_seconds ? ` · ${mmss(story.duration_seconds)}` : ""}
          </p>
        </div>
        {story.canEdit && (
          <div className="flex gap-1">
            <button type="button" onClick={() => setEditing((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-secondary" aria-label="עריכת הסיפור">
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className={`flex h-10 items-center justify-center rounded-md px-2 text-[13px] ${confirming ? "bg-destructive text-destructive-foreground" : "hover:bg-secondary text-muted-foreground"}`}
              aria-label="מחיקת הסיפור"
            >
              <Trash2 className="h-4 w-4" />
              {confirming && "בטוח?"}
            </button>
          </div>
        )}
      </header>

      {story.audio_file_uri && (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-float"
            aria-label={playing ? "עצירת ההקלטה" : "השמעת ההקלטה"}
          >
            {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }} />
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">{mmss(time)} / {duration ? mmss(duration) : "--:--"}</p>
          </div>
          {url && (
            <audio
              ref={audio}
              src={url}
              preload="none"
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || duration)}
              onEnded={() => {
                setPlaying(false);
                setTime(0);
              }}
            />
          )}
        </div>
      )}

      {editing ? (
        <div className="mt-3 space-y-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-11 text-[16px]" aria-label="כותרת הסיפור" />
          <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} className="min-h-28 text-[16px]" aria-label="תמלול הסיפור" />
          <Button onClick={save} disabled={busy} className="h-11 rounded-md text-[15px]">שמירה</Button>
        </div>
      ) : (
        body && (
          <div className="mt-3">
            <p className="whitespace-pre-wrap text-[16px] leading-relaxed">{shown}{!open && body.length > 220 ? "…" : ""}</p>
            {body.length > 220 && (
              <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 text-[14px] font-medium text-primary">
                {open ? "הצגה קצרה" : "קריאת הכל"}
              </button>
            )}
          </div>
        )
      )}
    </article>
  );
}