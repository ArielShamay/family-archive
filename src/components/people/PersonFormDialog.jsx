import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { savePerson } from "@/lib/people-fns";
import { optimistic, optimistically } from "@/lib/optimistic";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export default function PersonFormDialog({ open, onOpenChange, person, initialName = "", onSaved }) {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (!open) return;
    if (person) {
      setForm({
        first_name: person.first_name || "",
        last_name: person.last_name || "",
        maiden_name: person.maiden_name || "",
        birth_date: person.birth_date ? String(person.birth_date).slice(0, 10) : "",
        birth_place: person.birth_place || "",
        death_date: person.death_date ? String(person.death_date).slice(0, 10) : "",
        bio: person.bio || "",
      });
    } else {
      const parts = (initialName || "").trim().split(/\s+/);
      setForm({ first_name: parts[0] || "", last_name: parts.slice(1).join(" "), maiden_name: "", birth_date: "", birth_place: "", death_date: "", bio: "" });
    }
  }, [open, person, initialName]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const field = "h-12 rounded-md text-[16px]";

  async function save() {
    if (!form.first_name?.trim()) return toast.error("צריך שם פרטי");
    setBusy(true);
    try {
      const payload = {
        ...(person ? { id: person.id } : {}),
        first_name: form.first_name.trim(),
        last_name: form.last_name?.trim() || undefined,
        maiden_name: form.maiden_name?.trim() || undefined,
        birth_date: form.birth_date || undefined,
        birth_place: form.birth_place?.trim() || undefined,
        death_date: form.death_date || undefined,
        bio: form.bio?.trim() || undefined,
      };
      // The tree shows the new name before the server answers, and reverts if it refuses.
      const preview = { id: person?.id || `temp-${Date.now()}`, name: `${payload.first_name} ${payload.last_name || ""}`.trim(), ...payload };
      const saved = await optimistically(
        qc,
        [["people"], ["tree"]],
        () =>
          person
            ? optimistic.patch(qc, [["people"], ["tree"]], person.id, preview)
            : optimistic.add(qc, [["people"], ["tree"]], preview),
        () => savePerson({ data: payload }),
        "לא הצלחתי לשמור את הפרטים, השינוי בוטל",
      );
      toast(person ? "הפרטים נשמרו" : "האדם נוסף לעץ");
      onOpenChange(false);
      onSaved?.(saved);
    } catch {
      // The optimistic helper already put the old data back and said so.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{person ? "עריכת פרטים" : "אדם חדש"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="p-first">שם פרטי</Label>
              <Input id="p-first" value={form.first_name || ""} onChange={(e) => set({ first_name: e.target.value })} className={field} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-last">שם משפחה</Label>
              <Input id="p-last" value={form.last_name || ""} onChange={(e) => set({ last_name: e.target.value })} className={field} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-maiden">שם נעורים</Label>
            <Input id="p-maiden" value={form.maiden_name || ""} onChange={(e) => set({ maiden_name: e.target.value })} className={field} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="p-birth">תאריך לידה</Label>
              <Input id="p-birth" type="date" value={form.birth_date || ""} onChange={(e) => set({ birth_date: e.target.value })} className={field} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-death">תאריך פטירה</Label>
              <Input id="p-death" type="date" value={form.death_date || ""} onChange={(e) => set({ death_date: e.target.value })} className={field} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-place">מקום לידה</Label>
            <Input id="p-place" value={form.birth_place || ""} onChange={(e) => set({ birth_place: e.target.value })} className={field} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-bio">ביוגרפיה קצרה</Label>
            <Textarea id="p-bio" value={form.bio || ""} onChange={(e) => set({ bio: e.target.value })} className="min-h-24 text-[16px]" />
          </div>
          <Button onClick={save} disabled={busy} className="h-12 w-full rounded-md text-[17px]">
            {busy && <Loader2 className="h-5 w-5 animate-spin" />}
            שמירה
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}