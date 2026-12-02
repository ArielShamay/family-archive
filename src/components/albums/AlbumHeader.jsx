import { Copy, FolderPlus, ImagePlus, MapPin, MoreHorizontal, Pencil, Image as ImageIcon, Sparkles, Trash2, Users } from "lucide-react";
import { useSignedUrl } from "@/lib/signedUrls";
import { hashToDataUrl } from "@/lib/thumbhashUrl";
import { VisibilityLock } from "@/components/sharing/VisibilityInfo";
import { VIS_LABEL } from "@/lib/format";
import { yearsRange } from "@/components/albums/AlbumCard";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function AlbumHeader({ album, parent, canAdd, canManage, onAction, onPlace, count, coverId, coverThumbhash }) {
  const url = useSignedUrl(coverId, "thumb");
  const bg = url || hashToDataUrl(coverThumbhash);
  const place = album.location_inherited && parent ? parent.place_name : album.place_name;
  const vis = album.effective_visibility || album.visibility;
  const meta = [yearsRange(album.date_start, album.date_end), count == null ? null : `${count} תמונות`].filter(Boolean);
  const btn = "h-12 rounded-md text-[16px] [&_svg]:size-5";

  return (
    <section className="relative overflow-hidden rounded-lg border bg-card">
      {bg && <div className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl opacity-50" style={{ backgroundImage: `url(${bg})` }} />}
      <div className="absolute inset-0 bg-card/60" />
      <div className="relative flex flex-col md:flex-row md:items-end gap-5 p-5 md:p-8">
        <div className="w-36 md:w-56 aspect-[4/3] rounded-lg overflow-hidden bg-secondary shrink-0">
          {bg && <img src={bg} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-heading font-bold text-[28px] md:text-[32px] leading-tight">{album.name}</h1>
          <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{meta.join(" · ")}</span>
            {place ? (
              <button
                type="button"
                onClick={onPlace}
                className="inline-flex items-center gap-1 rounded-md hover:text-primary hover:underline"
                title="הצגה על המפה"
              >
                <MapPin className="h-4 w-4" />
                {place}
              </button>
            ) : (
              canManage && (
                <button type="button" onClick={() => onAction("edit")} className="inline-flex items-center gap-1 hover:text-primary">
                  <MapPin className="h-4 w-4" />
                  הוספת מקום
                </button>
              )
            )}
            <VisibilityLock
              visibility={vis}
              emails={album.effective_viewers || album.allowed_emails}
              title={album.name}
              label={VIS_LABEL[vis]}
            />
          </p>
          {album.description && <p className="mt-2 max-w-2xl">{album.description}</p>}
          <div className="flex flex-wrap gap-2 mt-4">
            {canAdd && <Button className={btn} onClick={() => onAction("upload")}><ImagePlus />הוספת תמונות</Button>}
            {canAdd && !album.parent_album_id && (
              <Button variant="outline" className={btn} onClick={() => onAction("sub")}><FolderPlus />תת-אלבום חדש</Button>
            )}
            {canManage && <Button variant="outline" className={btn} onClick={() => onAction("share")}><Users />שיתוף ופרטיות</Button>}
            {canManage && (
              <DropdownMenu dir="rtl">
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className={btn} aria-label="פעולות נוספות"><MoreHorizontal />עוד</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("edit")}><Pencil className="h-4 w-4" />עריכת פרטים</DropdownMenuItem>
                  <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("cover")}><ImageIcon className="h-4 w-4" />החלפת תמונת אלבום</DropdownMenuItem>
                  <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("ai")}><Sparkles className="h-4 w-4" />ניתוח AI לתמונות</DropdownMenuItem>
                  <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("duplicates")}><Copy className="h-4 w-4" />חיפוש כפילויות</DropdownMenuItem>
                  <DropdownMenuItem className="h-11 gap-2 text-destructive" onSelect={() => onAction("delete")}><Trash2 className="h-4 w-4" />מחיקת אלבום</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}