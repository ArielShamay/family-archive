import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { refreshAlbums } from "@/lib/server-fns";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function DeleteAlbumDialog({ open, onOpenChange, album }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  async function remove() {
    await base44.entities.Album.delete(album.id);
    if (album.parent_album_id) await refreshAlbums({ data: { albumIds: [album.parent_album_id] } });
    qc.invalidateQueries({ queryKey: ["albums"] });
    toast(`האלבום "${album.name}" נמחק`);
    if (album.parent_album_id) navigate({ to: "/albums/$albumId", params: { albumId: album.parent_album_id } });
    else navigate({ to: "/" });
  }
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader className="text-right">
          <AlertDialogTitle>למחוק את האלבום "{album?.name}"?</AlertDialogTitle>
          <AlertDialogDescription>האלבום ריק, ולכן לא יימחקו תמונות.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="h-12">ביטול</AlertDialogCancel>
          <AlertDialogAction onClick={remove} className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90">מחיקה</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}