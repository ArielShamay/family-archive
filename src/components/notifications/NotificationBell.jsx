import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, Copy, ImagePlus, Sparkles, BookOpen, X } from "lucide-react";
import { toast } from "sonner";
import { clearNotification, listNotifications, markNotifications, resolveDuplicate } from "@/lib/notify-fns";
import { unreadNotifications } from "@/lib/server-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const ICON = { new_photos: ImagePlus, story_added: BookOpen, duplicate_request: Copy, ai_ready: Sparkles };

const when = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 3600) return `לפני ${Math.max(1, Math.round(diff / 60))} דקות`;
  if (diff < 86400) return `לפני ${Math.round(diff / 3600)} שעות`;
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "short" });
};

export default function NotificationBell({ tone = "light" }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data, isPending } = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: () => listNotifications({ data: {} }),
    enabled: open,
  });
  const unread = useQuery({ queryKey: ["notifications", "unread"], queryFn: () => unreadNotifications().then((r) => r.count) }).data || 0;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["notifications"] });
    qc.invalidateQueries({ queryKey: ["media"] });
    qc.invalidateQueries({ queryKey: ["albums"] });
  };

  async function markAll() {
    await markNotifications({ data: { read: true } });
    refresh();
  }

  async function decide(note, approve) {
    try {
      const res = await resolveDuplicate({ data: { id: note.id, approve } });
      toast(approve ? `הועברו ${res.trashed} תמונות לסל המחזור` : "הבקשה נדחתה");
      refresh();
    } catch {
      toast.error("לא הצלחתי לבצע את הפעולה");
    }
  }

  async function dismiss(note) {
    await clearNotification({ data: { id: note.id } });
    refresh();
  }

  const items = data?.items || [];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`התראות${unread ? `, ${unread} חדשות` : ""}`}
        className={`relative flex h-12 w-12 items-center justify-center rounded-md ${tone === "dark" ? "text-white/90 hover:bg-white/10" : "hover:bg-secondary"}`}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -left-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading">התראות</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{unread ? `${unread} שלא נקראו` : "הכל נקרא"}</span>
            {unread > 0 && (
              <Button variant="ghost" className="h-10 rounded-md px-3 text-[14px]" onClick={markAll}>
                <Check className="h-4 w-4" />סמן הכל כנקרא
              </Button>
            )}
          </div>

          {isPending ? (
            <div className="h-24 animate-pulse rounded-md bg-secondary" />
          ) : items.length ? (
            <ul className="divide-y rounded-md border">
              {items.map((n) => {
                const Icon = ICON[n.type] || Bell;
                const pending = n.type === "duplicate_request" && n.status === "pending";
                return (
                  <li key={n.id} className={`p-3 ${n.read ? "" : "bg-accent/40"}`}>
                    <div className="flex gap-3">
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] leading-relaxed">{n.message}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">
                          {n.actor_name ? `${n.actor_name} · ` : ""}{when(n.created_date)}
                        </p>
                        {pending && (
                          <div className="mt-2 flex gap-2">
                            <Button onClick={() => decide(n, true)} className="h-10 rounded-md px-3 text-[14px]">
                              <Check className="h-4 w-4" />אשר
                            </Button>
                            <Button variant="outline" onClick={() => decide(n, false)} className="h-10 rounded-md px-3 text-[14px]">
                              <X className="h-4 w-4" />דחה
                            </Button>
                          </div>
                        )}
                      </div>
                      <button type="button" onClick={() => dismiss(n)} aria-label="הסרת ההתראה" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-md border border-dashed p-4 text-[15px] text-muted-foreground">
              אין התראות עדיין. כאן יופיעו תמונות חדשות באלבומים שלכם, סיפורים על התמונות שלכם ובקשות כפילויות.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}