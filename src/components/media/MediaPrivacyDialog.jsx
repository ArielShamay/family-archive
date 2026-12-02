import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import VisibilityPicker from "@/components/albums/VisibilityPicker";
import VisibilitySummary from "@/components/sharing/VisibilitySummary";
import { combine, normEmails, sameSetting, settingOf, VIS_TITLE } from "@/lib/visibility";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function MediaPrivacyDialog({ open, onOpenChange, items, onSave, albumSetting, onChangeAlbum }) {
  const [v, setV] = useState({ visibility: "inherit", allowed_emails: [], allowed_circle_ids: [] });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && items?.length) {
      const first = items[0];
      setV({
        visibility: first.visibility || "inherit",
        allowed_emails: first.allowed_emails || [],
        allowed_circle_ids: first.allowed_circle_ids || [],
      });
    }
  }, [open, items]);

  const requested = settingOf({ visibility: v.visibility, allowed_emails: v.allowed_emails });
  const effective = combine(albumSetting || { v: "family", emails: [] }, requested);
  const widened = v.visibility !== "inherit" && !sameSetting(effective, requested);
  const many = (items?.length || 0) > 1;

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
          <DialogTitle className="font-heading text-[22px]">מי רואה {many ? `את ${items.length} התמונות` : "את התמונה"}?</DialogTitle>
          <DialogDescription>אפשר רק לצמצם את מי שרואה, לא להרחיב.</DialogDescription>
        </DialogHeader>
        <VisibilityPicker
          includeInherit
          value={v.visibility}
          emails={v.allowed_emails}
          circleIds={v.allowed_circle_ids}
          onChange={setV}
        />
        {widened && (
          <div className="space-y-3 rounded-md border border-primary/40 bg-accent p-4">
            <p className="flex items-start gap-2 text-[15px]">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>
                האלבום מוגדר ל"{VIS_TITLE[effective.v]}" ולכן התמונה לא יכולה להיות גלויה ליותר אנשים ממנו.
                אפשר רק לצמצם את מי שרואה. כדי להרחיב, צריך לשנות את הגדרות האלבום.
              </span>
            </p>
            {onChangeAlbum && (
              <Button variant="outline" className="h-11 rounded-md" onClick={onChangeAlbum}>
                שינוי הגדרות האלבום
              </Button>
            )}
          </div>
        )}
        <VisibilitySummary visibility={effective.v} emails={normEmails(effective.emails)} prefix="יראו בפועל:" />
        <Button onClick={save} disabled={busy} className="h-12 rounded-md text-[17px]">
          {busy ? "שומר..." : "שמירה"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}