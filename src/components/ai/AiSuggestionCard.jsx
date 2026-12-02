import { useState } from "react";
import { Check, Loader2, Pencil, ScanText, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { aiApprove, aiSkip, aiTranscribe } from "@/lib/ai-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const AI_EVENT_LABEL = {
  wedding: "חתונה", holiday: "חג", army: "צבא", trip: "טיול", birthday: "יום הולדת",
  memorial: "אזכרה", everyday: "יום יום", other: "אחר",
};

const yearsText = (m) => {
  if (!m.ai_year_from) return null;
  const to = m.ai_year_to && m.ai_year_to !== m.ai_year_from ? m.ai_year_to : null;
  return to ? `בערך ${m.ai_year_from}–${to}` : `בערך ${m.ai_year_from}`;
};

function Row({ label, children }) {
  return (
    <p className="text-[15px] leading-relaxed">
      <span className="text-muted-foreground">{label}: </span>
      {children}
    </p>
  );
}

export default function AiSuggestionCard({ item, onDone, compact = false }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [caption, setCaption] = useState(item.caption || [item.ai_title, item.ai_description].filter(Boolean).join(". "));
  const [date, setDate] = useState(
    item.taken_at ? String(item.taken_at).slice(0, 10) : item.ai_year_from ? `${Math.round((item.ai_year_from + (item.ai_year_to || item.ai_year_from)) / 2)}-07-01` : "",
  );

  const years = yearsText(item);
  const conf = typeof item.ai_date_confidence === "number" ? Math.round(item.ai_date_confidence * 100) : null;
  const longText = (item.ai_visible_text || "").length > 80;

  async function approve() {
    setBusy(true);
    try {
      const res = await aiApprove({
        data: {
          mediaId: item.id,
          ...(editing ? { caption, taken_at: date ? new Date(`${date}T12:00:00Z`).toISOString() : undefined } : {}),
        },
      });
      toast("ההצעה אושרה ונשמרה בתמונה");
      onDone?.(res.item);
    } catch {
      toast.error("לא הצלחתי לאשר את ההצעה");
    } finally {
      setBusy(false);
    }
  }

  async function skip() {
    setBusy(true);
    try {
      await aiSkip({ data: { mediaId: item.id } });
      onDone?.(null);
    } finally {
      setBusy(false);
    }
  }

  async function transcribe() {
    setTranscribing(true);
    try {
      const res = await aiTranscribe({ data: { mediaId: item.id } });
      toast("התמלול נשמר בהצעות");
      onDone?.(res.item, "keep");
    } catch {
      toast.error("התמלול נכשל, נסו שוב");
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <article className={compact ? "rounded-md border border-primary/30 bg-accent/40 p-3" : "rounded-lg border border-primary/30 bg-accent/40 p-4"}>
      <header className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[12px] font-medium text-primary-foreground">
          <Sparkles className="h-3 w-3" />
          הצעת AI
        </span>
        {item.ai_event_type && <span className="rounded-full bg-secondary px-2 py-0.5 text-[12px]">{AI_EVENT_LABEL[item.ai_event_type]}</span>}
        {years && <span className="text-[13px] text-muted-foreground">{years}{conf != null ? ` · ביטחון ${conf}%` : ""}</span>}
      </header>

      <h3 className="mt-2 font-heading font-bold text-[17px] leading-snug">{item.ai_title || "ללא כותרת"}</h3>
      {item.ai_description && <p className="mt-1 text-[15px] leading-relaxed">{item.ai_description}</p>}

      <div className="mt-2 space-y-1">
        {item.ai_place && <Row label="מקום משוער">{item.ai_place}</Row>}
        {item.ai_people_count > 0 && <Row label="אנשים בתמונה">{item.ai_people_count}</Row>}
        {!!(item.ai_people || []).length && <Row label="תיאור האנשים">{(item.ai_people || []).join(", ")}</Row>}
        {!!(item.ai_tags || []).length && (
          <div className="flex flex-wrap gap-1 pt-1">
            {(item.ai_tags || []).map((t) => (
              <span key={t} className="rounded-full bg-secondary px-2 py-0.5 text-[12px]">#{t}</span>
            ))}
          </div>
        )}
        {item.ai_visible_text && (
          <div className="rounded-md bg-card p-2">
            <p className="text-[12px] text-muted-foreground">טקסט שזוהה{item.ai_text_language ? ` (${item.ai_text_language})` : ""}</p>
            <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed line-clamp-4">{item.ai_visible_text}</p>
            {item.ai_transcript_he && item.ai_transcript_he !== item.ai_visible_text && (
              <>
                <p className="mt-2 text-[12px] text-muted-foreground">תרגום לעברית</p>
                <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed line-clamp-4">{item.ai_transcript_he}</p>
              </>
            )}
            {longText && !item.ai_transcript_he && (
              <Button variant="outline" className="mt-2 h-10 rounded-md text-[14px]" onClick={transcribe} disabled={transcribing}>
                {transcribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}
                תמלול מלא ותרגום
              </Button>
            )}
          </div>
        )}
        {!!(item.ai_questions || []).length && (
          <ul className="list-disc pr-5 text-[14px] text-muted-foreground">
            {(item.ai_questions || []).map((q) => <li key={q}>{q}</li>)}
          </ul>
        )}
      </div>

      {editing && (
        <div className="mt-3 space-y-2">
          <label className="block text-sm font-medium" htmlFor={`cap-${item.id}`}>כיתוב</label>
          <Textarea id={`cap-${item.id}`} value={caption} onChange={(e) => setCaption(e.target.value)} className="min-h-20 text-[15px]" />
          <label className="block text-sm font-medium" htmlFor={`date-${item.id}`}>תאריך</label>
          <Input id={`date-${item.id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-12 text-[16px]" />
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={approve} disabled={busy} className="h-11 rounded-md px-4 text-[15px]">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          אישור
        </Button>
        <Button variant="outline" onClick={() => setEditing((v) => !v)} className="h-11 rounded-md px-4 text-[15px]">
          <Pencil className="h-4 w-4" />
          {editing ? "ביטול עריכה" : "עריכה"}
        </Button>
        <Button variant="ghost" onClick={skip} disabled={busy} className="h-11 rounded-md px-4 text-[15px] text-muted-foreground">
          <X className="h-4 w-4" />
          דילוג
        </Button>
      </div>
    </article>
  );
}