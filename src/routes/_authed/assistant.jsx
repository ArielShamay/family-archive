import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import { ChevronRight, Loader2, Send, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import WhatsAppButton from "@/components/common/WhatsAppButton";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/assistant")({
  component: AssistantPage,
  head: () => ({ meta: [{ title: "עוזר הארכיון · הארכיון המשפחתי" }] }),
});

function AssistantPage() {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    let unsubscribe;
    let alive = true;
    (async () => {
      try {
        const list = await base44.agents.listConversations({ agent_name: "archive_helper" });
        const items = Array.isArray(list) ? list : list?.conversations || [];
        const conv = items[0] || (await base44.agents.createConversation({ agent_name: "archive_helper", metadata: { name: "שיחה עם העוזר" } }));
        if (!alive) return;
        setConversation(conv);
        const full = await base44.agents.getConversation(conv.id);
        if (!alive) return;
        setMessages(full?.messages || []);
        unsubscribe = base44.agents.subscribeToConversation(conv.id, (data) => setMessages(data.messages || []));
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function send() {
    const content = text.trim();
    if (!content || !conversation || busy) return;
    setText("");
    setBusy(true);
    try {
      await base44.agents.addMessage(conversation, { role: "user", content });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col py-5" style={{ minHeight: "calc(100dvh - 9rem)" }}>
      <Link to="/" className="mb-2 inline-flex h-10 items-center gap-1 text-[15px] text-muted-foreground hover:text-foreground">
        <ChevronRight className="h-4 w-4" />
        חזרה לאלבומים
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 font-heading text-[28px] font-bold">
          <Sparkles className="h-6 w-6 text-primary" />
          עוזר הארכיון
        </h1>
        <WhatsAppButton compact />
      </div>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        אפשר לשאול על הארכיון, לבקש לעזור לארגן תמונות, או להמשיך את השיחה בוואטסאפ. העוזר רואה רק את מה שמותר לכם לראות.
      </p>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto rounded-lg border bg-card p-4">
        {failed && <p className="text-[15px] text-muted-foreground">העוזר לא זמין כרגע. אפשר לנסות שוב מאוחר יותר.</p>}
        {!messages.length && !failed && (
          <div className="space-y-2 text-[15px] text-muted-foreground">
            <p>אפשר לשאול למשל:</p>
            <ul className="list-disc pr-5">
              <li>"כמה תמונות יש בדלתון 2021?"</li>
              <li>"מה יש מהשנה 1985?"</li>
              <li>"לאיזה אלבום כדאי לשייך תמונה מהים?"</li>
            </ul>
          </div>
        )}
        {messages.map((m, i) => {
          const mine = m.role === "user";
          return (
            <div key={m.id || i} className={mine ? "flex justify-start" : "flex justify-end"}>
              <div className={`max-w-[85%] rounded-lg px-3 py-2 text-[16px] leading-relaxed ${mine ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                {mine ? m.content : <ReactMarkdown>{m.content || ""}</ReactMarkdown>}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="mt-3 flex items-end gap-2"
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="כתבו הודעה לעוזר"
          aria-label="הודעה לעוזר"
          className="min-h-12 flex-1 resize-none rounded-md border bg-card px-3 py-2 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="h-12 rounded-md px-4 text-[16px]">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          שליחה
        </Button>
      </form>
    </div>
  );
}