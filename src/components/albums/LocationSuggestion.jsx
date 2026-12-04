import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin, X } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { suggestAlbumLocation } from "@/lib/server-fns";
import { updateAlbum } from "@/lib/album-fns";
import { Button } from "@/components/ui/button";

// Shown on an album that has photos with GPS but no place yet: one tap puts it on the map.
export default function LocationSuggestion({ album, canManage }) {
  const [suggestion, setSuggestion] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (!canManage || !album || album.lat != null || !album.photo_count) return;
    let alive = true;
    suggestAlbumLocation({ data: { albumId: album.id } })
      .then((res) => alive && setSuggestion(res.suggestion))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [album?.id, album?.lat, album?.photo_count, canManage]);

  if (!canManage || !suggestion || hidden) return null;

  const accept = async () => {
    setBusy(true);
    try {
      await updateAlbum({ data: {
        id: album.id,
        lat: suggestion.lat,
        lng: suggestion.lng,
        place_name: suggestion.name || "מקום מהתמונות",
        location_inherited: false,
      } });
      qc.invalidateQueries({ queryKey: ["albums"] });
      qc.invalidateQueries({ queryKey: ["map"] });
      toast("האלבום שויך למקום והופיע על המפה");
      setHidden(true);
    } catch {
      toast.error("לא הצלחנו לשייך את המקום, נסו שוב");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 flex items-start gap-3 rounded-lg border bg-accent/50 p-4">
      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p>
          נראה שהתמונות צולמו ליד <span className="font-medium">{suggestion.name || "מקום אחד"}</span>. לשייך את האלבום למקום הזה?
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="h-11 rounded-md" onClick={accept} disabled={busy}>
            {busy ? "משייך…" : "כן, לשייך למקום"}
          </Button>
          <Button variant="ghost" className="h-11 rounded-md" onClick={() => setHidden(true)}>
            לא עכשיו
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setHidden(true)}
        className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-secondary"
        aria-label="סגירה"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}