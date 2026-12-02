import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { recomputeVisibility } from "@/lib/server-fns";
import VisibilityPicker from "@/components/albums/VisibilityPicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function SharingDialog({ open, onOpenChange, album, onSaved }) {
  const [v, setV] = useState({ visibility: "family", allowed_emails: [], allowed_circle_ids: [] });
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (open && album) {
      setV({
        visibility: album.visibility || "family",
        allowed_emails: album.allowed_emails || [],
        allowed_circle_ids: album.allowed_circle_ids || [],
      });
    }
  }, [open, album]);

  async function save() {
    setBusy(true);
    try {
      await base44.entities.Album.update(album.id, {
        visibility: v.visibility,
        allowed_emails: v.visibility === "selected" ? v.allowed_emails : [],
        allowed_circle_ids: v.visibility === "selected" ? v.allowed_circle_ids : [],
      });
      await recomputeVisibility({ data: { albumId: album.id } });
      qc.invalidateQueries({ queryKey: ["albums"] });
      qc.invalidateQueries({ queryKey: ["map"] });
      toast("הגדרות השיתוף נשמרו");
      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("השמירה נכשלה, נסו שוב");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-right">
          <DialogTitle className="font-heading text-[22px]">שיתוף ופרטיות</DialogTitle>
          <DialogDescription>
            ההגדרה חלה על האלבום, על תתי-האלבומים ועל כל התמונות שבהם. אפשר רק לצמצם את מי שרואה, לא להרחיב.
          </DialogDescription>
        </DialogHeader>
        <VisibilityPicker
          value={v.visibility}
          emails={v.allowed_emails}
          circleIds={v.allowed_circle_ids}
          onChange={setV}
        />
        <Button onClick={save} disabled={busy} className="h-12 rounded-md text-[17px]">
          {busy ? "מעדכן את כל התמונות..." : "שמירה"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}