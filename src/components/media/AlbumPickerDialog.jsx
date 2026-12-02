import { Folder, FolderOpen } from "lucide-react";
import { useAllAlbums } from "@/lib/queries";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function AlbumPickerDialog({ open, onOpenChange, title, description, excludeId, onPick }) {
  const { data, isPending } = useAllAlbums();
  const all = data || [];
  const tops = all.filter((a) => !a.parent_album_id);
  const kids = (id) => all.filter((a) => a.parent_album_id === id);
  const Row = ({ a, sub }) => (
    <button
      type="button"
      disabled={a.id === excludeId}
      onClick={() => onPick(a)}
      className={`w-full flex items-center gap-3 min-h-14 px-3 rounded-md text-right hover:bg-secondary disabled:opacity-40 ${sub ? "pr-10" : ""}`}
    >
      {sub ? <FolderOpen className="h-5 w-5 text-muted-foreground" /> : <Folder className="h-5 w-5 text-primary" />}
      <span className="flex-1 font-medium truncate">{a.name}</span>
      <span className="text-sm text-muted-foreground">{a.photo_count || 0}</span>
    </button>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto">
        <DialogHeader className="text-right">
          <DialogTitle className="font-heading text-[22px]">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {isPending ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : (
          <div className="space-y-0.5">
            {tops.map((a) => (
              <div key={a.id}>
                <Row a={a} />
                {kids(a.id).map((k) => <Row key={k.id} a={k} sub />)}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}