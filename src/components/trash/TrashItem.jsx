import { RotateCcw, Trash2 } from "lucide-react";
import MediaThumb from "@/components/media/MediaThumb";

export default function TrashItem({ item, onRestore, onDelete }) {
  const daysLeft = Math.max(0, 30 - Math.floor((Date.now() - new Date(item.deleted_at).getTime()) / 86400000));
  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      <MediaThumb item={item} className="aspect-square w-full" />
      <div className="p-2 space-y-1">
        <p className="text-sm text-muted-foreground text-center">עוד {daysLeft} ימים</p>
        <div className="grid grid-cols-2 gap-1">
          <button type="button" onClick={() => onRestore(item)} className="h-12 rounded-md flex flex-col items-center justify-center text-xs font-medium hover:bg-secondary">
            <RotateCcw className="h-4 w-4" />שחזור
          </button>
          <button type="button" onClick={() => onDelete(item)} className="h-12 rounded-md flex flex-col items-center justify-center text-xs font-medium text-destructive hover:bg-secondary">
            <Trash2 className="h-4 w-4" />מחיקה לצמיתות
          </button>
        </div>
      </div>
    </div>
  );
}