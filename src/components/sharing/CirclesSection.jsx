import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Circle as CircleIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCircles } from "@/lib/queries";
import { applyCircle, circleUsage, deleteCircle, saveCircle } from "@/lib/server-fns";
import CircleFormDialog from "@/components/sharing/CircleFormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function CirclesSection() {
  const qc = useQueryClient();
  const { data: circles, isPending } = useCircles();
  const [editing, setEditing] = useState(null); // null | "new" | circle
  const [removing, setRemoving] = useState(null);
  const [pending, setPending] = useState(null); // { circle, previous }
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["circles"] });
    qc.invalidateQueries({ queryKey: ["albums"] });
    qc.invalidateQueries({ queryKey: ["map"] });
  };

  async function save({ previous_emails, ...payload }) {
    await saveCircle({ data: payload });
    refresh();
    if (payload.id) {
      const usage = await circleUsage({ data: { id: payload.id } });
      if (usage.total) setPending({ circle: { ...payload, previous_emails }, usage });
    }
    toast("המעגל נשמר");
  }

  async function applyPending() {
    if (!pending) return;
    setBusy(true);
    try {
      const res = await applyCircle({ data: { id: pending.circle.id, previous_emails: pending.circle.previous_emails } });
      toast(`עודכנו ${res.albums} אלבומים ו-${res.media} תמונות`);
      setPending(null);
      refresh();
    } catch {
      toast.error("העדכון נכשל");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await deleteCircle({ data: { id: removing.id } });
      toast("המעגל נמחק");
      setRemoving(null);
      refresh();
    } catch {
      toast.error("המחיקה נכשלה");
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-heading font-bold text-[20px]">המעגלים שלי</h2>
          <p className="text-sm text-muted-foreground">קבוצות קבועות לשיתוף מהיר, למשל "הנכדים" או "האחים".</p>
        </div>
        <Button variant="outline" className="h-11 shrink-0 rounded-md" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" />מעגל חדש
        </Button>
      </div>

      {isPending ? (
        <Skeleton className="h-20 rounded-md" />
      ) : !circles?.length ? (
        <p className="rounded-md border border-dashed px-4 py-6 text-center text-muted-foreground">
          עוד אין מעגלים. מעגל חוסך לבחור את אותם אנשים בכל פעם.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {circles.map((c) => (
            <li key={c.id} className="flex min-h-16 items-center gap-3 px-3">
              <CircleIcon className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.name}</span>
                <span className="block text-sm text-muted-foreground">{c.member_emails?.length || 0} אנשים</span>
              </span>
              <button type="button" onClick={() => setEditing(c)} className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-secondary" aria-label="עריכת מעגל">
                <Pencil className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setRemoving(c)} className="flex h-11 w-11 items-center justify-center rounded-md text-destructive hover:bg-secondary" aria-label="מחיקת מעגל">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {pending && (
        <div className="space-y-2 rounded-md border border-primary/40 bg-accent p-4">
          <p className="text-[15px]">
            "{pending.circle.name}" משמש ב-{pending.usage.total} מקומות. לעדכן גם שם את מי שרואה?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 rounded-md" onClick={applyPending} disabled={busy}>
              {busy ? "מעדכן..." : "כן, לעדכן"}
            </Button>
            <Button variant="ghost" className="h-11 rounded-md" onClick={() => setPending(null)}>
              לא עכשיו
            </Button>
          </div>
        </div>
      )}

      <CircleFormDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        circle={editing === "new" ? null : editing}
        onSave={save}
      />

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>למחוק את המעגל?</AlertDialogTitle>
            <AlertDialogDescription>
              מי שכבר שותף איתו ימשיך לראות. רק הקיצור הזה ייעלם.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-12">ביטול</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90">
              מחיקה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}