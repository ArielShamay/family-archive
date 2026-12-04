import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { updateAlbum } from "@/lib/album-fns";
import MediaThumb from "@/components/media/MediaThumb";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

export async function setAlbumCover(album, item) {
  await updateAlbum({ data: { id: album.id, cover_media_id: item.id, cover_thumbhash: item.thumbhash || null } });
}

export default function CoverPickerDialog({ open, onOpenChange, album, albumIds }) {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["media", "cover-options", albumIds.join(",")],
    queryFn: () =>
      base44.entities.MediaItem.filter(
        { album_id: { $in: albumIds }, deleted_at: null, is_video: { $ne: true } },
        { sort: "taken_at", limit: 60 },
      ).then((p) => p.items),
    enabled: open,
  });

  async function pick(item) {
    await setAlbumCover(album, item);
    qc.invalidateQueries({ queryKey: ["albums"] });
    toast("תמונת האלבום עודכנה");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-right">
          <DialogTitle className="font-heading text-[22px]">בחירת תמונת אלבום</DialogTitle>
          <DialogDescription>הקישו על התמונה שתופיע על כרטיס האלבום</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
          {isPending
            ? Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-none" />)
            : data.map((m) => (
                <button key={m.id} type="button" onClick={() => pick(m)} className="aspect-square focus-visible:ring-2 ring-primary">
                  <MediaThumb item={m} className="h-full w-full" />
                </button>
              ))}
        </div>
        {!isPending && !data.length && <p className="text-muted-foreground text-center py-6">עוד אין תמונות באלבום</p>}
      </DialogContent>
    </Dialog>
  );
}