import { useEffect, useState } from "react";
import { toast } from "sonner";
import MemberPicker from "@/components/albums/MemberPicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function CircleFormDialog({ open, onOpenChange, circle, onSave }) {
  const [name, setName] = useState("");
  const [members, setMembers] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(circle?.name || "");
    setMembers(circle?.member_emails || []);
  }, [open, circle]);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onSave({
        id: circle?.id,
        name: name.trim(),
        member_emails: members,
        previous_emails: circle?.member_emails || [],
      });
      onOpenChange(false);
    } catch {
      toast.error("שמירת המעגל נכשלה");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-right">
          <DialogTitle className="font-heading text-[22px]">{circle ? "עריכת מעגל" : "מעגל חדש"}</DialogTitle>
          <DialogDescription>מעגל הוא קבוצה שמורה, למשל "משפחת אמא" או "הנכדים". אפשר לשתף איתו בקלות.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="circle-name">שם המעגל</Label>
            <Input
              id="circle-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="למשל: משפחת אמא"
              className="h-12 text-[17px]"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>מי במעגל?</Label>
            <MemberPicker selected={members} onChange={setMembers} showCircles={false} />
          </div>
          <Button type="submit" disabled={busy || !name.trim()} className="h-12 w-full rounded-md text-[17px]">
            {busy ? "שומר..." : "שמירת המעגל"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}