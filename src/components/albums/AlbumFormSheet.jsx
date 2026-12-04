import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { recomputeVisibility } from "@/lib/server-fns";
import { ensureAlbumAccess } from "@/lib/share-fns";
import { optimistic, rollback, snapshot } from "@/lib/optimistic";
import { TYPE_LABEL } from "@/lib/format";
import VisibilityPicker from "@/components/albums/VisibilityPicker";
import PlacePicker from "@/components/places/PlacePicker";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const initial = (album, parent, spot) => ({
  name: album?.name || "",
  type: album?.type || (parent ? "event" : "place"),
  description: album?.description || "",
  place_name: album?.place_name || spot?.place_name || "",
  lat: album?.lat ?? spot?.lat ?? null,
  lng: album?.lng ?? spot?.lng ?? null,
  location_inherited: album ? !!album.location_inherited : !!parent,
  visibility: album?.visibility || parent?.visibility || "family",
  allowed_emails: album?.allowed_emails || parent?.allowed_emails || [],
  allowed_circle_ids: album?.allowed_circle_ids || parent?.allowed_circle_ids || [],
  date_start: album?.date_start || "",
  date_end: album?.date_end || "",
});

export default function AlbumFormSheet({ open, onOpenChange, album, parent, initialLocation, onCreated }) {
  const [f, setF] = useState(() => initial(album, parent, initialLocation));
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  useEffect(() => {
    if (open) setF(initial(album, parent, initialLocation));
  }, [open, album, parent, initialLocation]);

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return;
    setBusy(true);
    try {
      const payload = {
        name: f.name.trim(), type: f.type, description: f.description,
        location_inherited: f.location_inherited,
        place_name: f.location_inherited ? null : f.place_name || null,
        lat: f.location_inherited ? null : f.lat ?? null,
        lng: f.location_inherited ? null : f.lng ?? null,
        visibility: f.visibility,
        allowed_emails: f.visibility === "selected" ? f.allowed_emails : [],
        allowed_circle_ids: f.visibility === "selected" ? f.allowed_circle_ids : [],
      };
      // The grid and the map show the change at once; a refused write puts them back.
      const prefixes = [["albums"], ["map"]];
      const before = snapshot(qc, prefixes);
      if (album) {
        if (f.date_start !== (album.date_start || "") || f.date_end !== (album.date_end || "")) {
          Object.assign(payload, { date_start: f.date_start || null, date_end: f.date_end || null, dates_manual: true });
        }
        optimistic.patch(qc, prefixes, album.id, payload);
        await base44.entities.Album.update(album.id, payload).catch((error) => {
          rollback(qc, before);
          throw error;
        });
        const sharingChanged =
          album.visibility !== payload.visibility ||
          (album.allowed_emails || []).join() !== payload.allowed_emails.join() ||
          (album.allowed_circle_ids || []).join() !== payload.allowed_circle_ids.join();
        if (sharingChanged) await recomputeVisibility({ data: { albumId: album.id } });
        // A moved sub-album inherits from its new parent, so the access rows are recomputed.
        if (album.parent_album_id !== (parent?.id || null)) await ensureAlbumAccess({ data: { albumId: album.id } });
        toast("האלבום עודכן");
      } else {
        const draft = { ...payload, parent_album_id: parent?.id || null, id: `temp-${Date.now()}`, photo_count: 0 };
        optimistic.add(qc, prefixes, draft);
        const created = await base44.entities.Album.create({ ...payload, parent_album_id: parent?.id || null }).catch((error) => {
          rollback(qc, before);
          throw error;
        });
        await ensureAlbumAccess({ data: { albumId: created.id } });
        await recomputeVisibility({ data: { albumId: created.id } });
        toast(`האלבום "${created.name}" נוצר`);
        // A form opened from the map stays on the map: the new pin appears right there.
        if (onCreated) onCreated(created);
        else navigate({ to: "/albums/$albumId", params: { albumId: created.id } });
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.status === 403 ? "אין לך הרשאה ליצור או לערוך אלבומים" : "השמירה נכשלה, נסו שוב");
    } finally {
      // Whatever happened, the screen now shows the server's truth.
      qc.invalidateQueries({ queryKey: ["albums"] });
      qc.invalidateQueries({ queryKey: ["map"] });
      setBusy(false);
    }
  }

  const title = album ? "עריכת אלבום" : parent ? `תת-אלבום חדש ב"${parent.name}"` : "אלבום חדש";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-lg sm:max-w-xl sm:mx-auto" dir="rtl">
        <SheetHeader className="text-right">
          <SheetTitle className="font-heading text-[22px]">{title}</SheetTitle>
          <SheetDescription>{album ? "שינוי הפרטים והשיתוף של האלבום" : "שם וקטגוריה, ואפשר להתחיל להוסיף תמונות"}</SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="space-y-5 py-4">
          <div className="space-y-2">
            <Label htmlFor="album-name">שם האלבום</Label>
            <Input id="album-name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="למשל: דלתון" className="h-12 text-[17px]" required autoFocus={!album} />
          </div>
          <div className="space-y-2">
            <Label>סוג</Label>
            <Select value={f.type} onValueChange={(type) => set({ type })} dir="rtl">
              <SelectTrigger className="h-12 text-[17px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="album-desc">תיאור</Label>
            <Textarea id="album-desc" value={f.description} onChange={(e) => set({ description: e.target.value })} rows={2} className="text-[17px]" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="album-place">מקום</Label>
            <PlacePicker value={f} onChange={set} parent={parent} />
          </div>
          {album && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="album-from">מתאריך</Label>
                <Input id="album-from" type="date" value={f.date_start} onChange={(e) => set({ date_start: e.target.value })} className="h-12" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="album-to">עד תאריך</Label>
                <Input id="album-to" type="date" value={f.date_end} onChange={(e) => set({ date_end: e.target.value })} className="h-12" />
              </div>
            </div>
          )}
          <div className="space-y-2">
            <Label>מי רואה?</Label>
            <VisibilityPicker value={f.visibility} emails={f.allowed_emails} circleIds={f.allowed_circle_ids} onChange={set} />
          </div>
          <Button type="submit" disabled={busy || !f.name.trim()} className="w-full h-12 text-[17px] rounded-md">
            {busy ? "שומר…" : album ? "שמירה" : "יצירת אלבום"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}