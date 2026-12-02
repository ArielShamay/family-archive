import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { createStory, transcribeStory, updateStory } from "@/lib/story-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const MAX_SECONDS = 600;
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function StoryComposer({ open, onOpenChange, mediaIds = [], personIds = [], albumId, narratorId, onSaved }) {
  const [mode, setMode] = useState("record");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const timer = useRef(null);
  const stream = useRef(null);

  const stopEverything = () => {
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setRecording(false);
  };

  useEffect(() => {
    if (!open) {
      stopEverything();
      setMode("record");
      setTitle("");
      setText("");
      setAudio(null);
      setSaved(null);
      setTranscript("");
      setSeconds(0);
    }
    return () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
      stopEverything();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function start() {
    try {
      const streamObj = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = streamObj;
      chunks.current = [];
      const rec = new MediaRecorder(streamObj);
      recorder.current = rec;
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        setAudio({ blob, url: URL.createObjectURL(blob), size: blob.size });
        stopEverything();
      };
      rec.start();
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) {
            rec.state === "recording" && rec.stop();
            return MAX_SECONDS;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      toast.error("אין גישה למיקרופון. אפשר לכתוב את הסיפור במקום.");
      setMode("type");
    }
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function save() {
    if (!title.trim() && !text.trim() && !audio) return toast.error("צריך כותרת, טקסט או הקלטה");
    setBusy(true);
    try {
      let audioUri;
      if (audio) {
        const uploaded = await base44.integrations.Core.UploadPrivateFile({
          file: new File([audio.blob], `story-${Date.now()}.webm`, { type: audio.blob.type || "audio/webm" }),
        });
        audioUri = uploaded.file_uri;
      }
      const res = await createStory({
        data: {
          title: title.trim() || text.trim().slice(0, 60) || "סיפור מהמשפחה",
          text: mode === "type" ? text.trim() || undefined : undefined,
          audio_file_uri: audioUri,
          audio_size_bytes: audio?.size,
          duration_seconds: audio ? seconds : undefined,
          transcript: mode === "type" ? text.trim() || undefined : undefined,
          narrator_person_id: narratorId,
          related_media_ids: mediaIds,
          related_person_ids: personIds,
          album_id: albumId,
        },
      });
      const story = res.story;
      setSaved(story);
      onSaved?.(story);
      if (audio) {
        setTranscribing(true);
        try {
          const t = await transcribeStory({ data: { id: story.id } });
          if (t.error === "too_large") toast("ההקלטה ארוכה מדי לתמלול אוטומטי. אפשר לכתוב את הסיפור בעצמכם.");
          else setTranscript(t.transcript || "");
        } catch {
          toast("התמלול לא הצליח. אפשר לכתוב את הטקסט בעצמכם.");
        } finally {
          setTranscribing(false);
        }
      } else {
        onOpenChange(false);
        toast("הסיפור נשמר");
      }
    } catch {
      toast.error("לא הצלחתי לשמור את הסיפור");
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (saved && transcript !== (saved.transcript || "")) {
      await updateStory({ data: { id: saved.id, transcript } });
    }
    onSaved?.(saved);
    onOpenChange(false);
    toast("הסיפור נשמר");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">ספר על התמונה</DialogTitle>
          <DialogDescription>אפשר להקליט עד עשר דקות, או לכתוב. הסיפור יוצג מתחת לתמונה.</DialogDescription>
        </DialogHeader>

        {saved ? (
          <div className="space-y-3">
            <p className="rounded-md bg-accent/50 p-3 text-[15px]">הסיפור נשמר. הנה התמלול, אפשר לתקן ולשמור.</p>
            {transcribing ? (
              <p className="flex items-center gap-2 text-[15px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />מתמלל את ההקלטה...</p>
            ) : (
              <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} className="min-h-32 text-[16px]" placeholder="תמלול ההקלטה, אפשר לערוך" />
            )}
            <Button onClick={finish} className="h-12 w-full rounded-md text-[16px]">סיום</Button>
          </div>
        ) : (
          <>
            <div className="inline-flex rounded-md border bg-card p-1">
              {[["record", "הקלטה"], ["type", "כתיבה"]].map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMode(v)}
                  disabled={recording || !!audio}
                  className={`h-10 rounded-sm px-4 text-[15px] font-medium ${mode === v ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="story-title">כותרת</Label>
              <Input id="story-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="למשל: הטיול הראשון לדלתון" className="h-12 text-[16px]" />
            </div>

            {mode === "record" ? (
              <div className="rounded-lg border p-4 text-center">
                {!audio ? (
                  <>
                    <button
                      type="button"
                      onClick={recording ? stop : start}
                      className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full text-white shadow-float ${recording ? "bg-destructive" : "bg-primary"}`}
                      aria-label={recording ? "עצירת הקלטה" : "התחלת הקלטה"}
                    >
                      {recording ? <Square className="h-7 w-7" /> : <Mic className="h-8 w-8" />}
                    </button>
                    {recording ? (
                      <p className="mt-3 flex items-center justify-center gap-2 text-[17px] font-medium">
                        <span className="h-3 w-3 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
                        מקליט {mmss(seconds)} מתוך 10:00
                      </p>
                    ) : (
                      <p className="mt-3 text-[15px] text-muted-foreground">לוחצים על המיקרופון ומתחילים לספר</p>
                    )}
                  </>
                ) : (
                  <div className="space-y-2 text-right">
                    <audio controls src={audio.url} className="w-full" />
                    <div className="flex items-center justify-between text-[14px] text-muted-foreground">
                      <span>{mmss(seconds)} · {(audio.size / 1024 / 1024).toFixed(1)}MB</span>
                      <Button variant="ghost" className="h-10 rounded-md px-2 text-[14px]" onClick={() => { setAudio(null); setSeconds(0); }}>
                        <Trash2 className="h-4 w-4" />הקלטה מחדש
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="story-text">הסיפור</Label>
                <Textarea id="story-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-32 text-[16px]" placeholder="מה קורה בתמונה? מי האנשים? איפה זה היה?" />
              </div>
            )}

            <Button onClick={save} disabled={busy || recording} className="h-12 w-full rounded-md text-[16px]">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              שמירת הסיפור
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}