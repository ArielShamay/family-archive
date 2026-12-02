import { useEffect, useState } from "react";
import VisibilityPicker from "@/components/albums/VisibilityPicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function MediaPrivacyDialog({ open, onOpenChange, items, onSave }) {
  const [v, setV] = useState({ visibility: "inherit", allowed_emails: [] });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open && items?.length) {
      const first = items[0];
      setV({ visibility: first.visibility || "inherit", allowed_emails: first.allowed_emails || [] });
    }
  }, [open, items]);

  async function save() {
    setBusy(true);
    try {
      await onSave(v);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-right">
          <DialogTitle className="font-heading text-[22px]">מי רואה {items?.length > 1 ? `את ${items.length} התמונות` : "את התמונה"}?</DialogTitle>
          <DialogDescription>הגדרה לתמונה יכולה רק לצמצם את מה שהאלבום מאפשר.</DialogDescription>
        </DialogHeader>
        <VisibilityPicker includeInherit value={v.visibility} emails={v.allowed_emails} onChange={setV} />
        <Button onClick={save} disabled={busy} className="h-12 text-[17px] rounded-md">{busy ? "שומר..." : "שמירה"}</Button>
      </DialogContent>
    </Dialog>
  );
}