import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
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
  const btn = "h-12 rounded-full text-[16px] [&_svg]:size-5";
  const glassBtn = "h-12 rounded-full border border-white/35 bg-white/15 text-[16px] text-white backdrop-blur-md hover:bg-white/25 hover:text-white [&_svg]:size-5";

  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);

  return (
    <section ref={ref} className="relative overflow-hidden rounded-3xl shadow-polaroid">
      <motion.div style={{ y }} className="absolute inset-0 scale-[1.12]">
        {bg ? (
          <img src={bg} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-golden-hour" />
        )}
      </motion.div>
      <div className="absolute inset-0 scrim-bottom" />
      <div className="grain absolute inset-0" />

      <div className="relative flex min-h-[280px] flex-col justify-end gap-3 p-5 text-white md:min-h-[360px] md:p-8">
        <div className="min-w-0">
          <h1 className="font-display text-[32px] font-semibold leading-[1.05] drop-shadow-sm md:text-[46px]">{album.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-hand text-[24px] leading-none text-white/95">
            <span>{meta.join(" · ")}</span>
            {place ? (
              <button type="button" onClick={onPlace} className="inline-flex items-center gap-1 hover:text-sun" title="הצגה על המפה">
                <MapPin className="h-4 w-4" />
                {place}
              </button>
            ) : (
              canManage && (
                <button type="button" onClick={() => onAction("edit")} className="inline-flex items-center gap-1 hover:text-sun">
                  <MapPin className="h-4 w-4" />
                  הוספת מקום
                </button>
              )
            )}
          </p>
          {album.description && <p className="mt-2 max-w-2xl text-[15px] text-white/90">{album.description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAdd && (
            <Button className={btn} onClick={() => onAction("upload")}>
              <ImagePlus />הוספת תמונות
            </Button>
          )}
          {canAdd && !album.parent_album_id && (
            <Button variant="ghost" className={glassBtn} onClick={() => onAction("sub")}>
              <FolderPlus />תת-אלבום חדש
            </Button>
          )}
          {canManage && (
            <Button variant="ghost" className={glassBtn} onClick={() => onAction("share")}>
              <Users />שיתוף ופרטיות
            </Button>
          )}
          {canManage && (
            <DropdownMenu dir="rtl">
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className={glassBtn} aria-label="פעולות נוספות">
                  <MoreHorizontal />עוד
                </Button>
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
          <VisibilityLock
            visibility={vis}
            emails={album.effective_viewers || album.allowed_emails}
            title={album.name}
            label={VIS_LABEL[vis]}
            className="!text-white"
          />
        </div>
      </div>
    </section>
  );
}