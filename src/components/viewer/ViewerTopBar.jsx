import { Download, FolderInput, FolderPlus, Image as ImageIcon, Info, Lock, MoreVertical, Trash2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { VisibilityLock } from "@/components/sharing/VisibilityInfo";
import { dayDate } from "@/lib/format";

function BarButton({ icon: Icon, label, ...props }) {
  return (
    <button type="button" className="min-w-12 h-14 px-2 flex flex-col items-center justify-center gap-0.5 rounded-md text-white/90 hover:bg-white/10 text-xs" {...props}>
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}

export default function ViewerTopBar({ item, canEditItem, canSetCover, onClose, onInfo, onDownload, onAction }) {
  return (
    <div className="absolute top-0 inset-x-0 z-10 flex items-center gap-1 px-2 pt-[env(safe-area-inset-top)] bg-black/50">
      <BarButton icon={X} label="סגירה" onClick={onClose} />
      <span className="flex-1 text-center text-white/90 font-medium truncate">{dayDate(item.taken_at)}</span>
      <VisibilityLock
        visibility={item.effective_visibility}
        emails={item.effective_viewers}
        title={item.caption || "מי רואה את התמונה"}
        tone="dark"
        className="h-12 w-12 justify-center"
      />
      <BarButton icon={Info} label="פרטים" onClick={onInfo} />
      <BarButton icon={Download} label="הורדה" onClick={onDownload} />
      <DropdownMenu dir="rtl">
        <DropdownMenuTrigger asChild>
          <BarButton icon={MoreVertical} label="עוד" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52 z-[60]">
          {canSetCover && <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("cover")}><ImageIcon className="h-4 w-4" />הגדרה כתמונת האלבום</DropdownMenuItem>}
          {canEditItem && (
            <>
              <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("move")}><FolderInput className="h-4 w-4" />העברה לאלבום</DropdownMenuItem>
              <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("add")}><FolderPlus className="h-4 w-4" />הוספה לאלבום נוסף</DropdownMenuItem>
              <DropdownMenuItem className="h-11 gap-2" onSelect={() => onAction("privacy")}><Lock className="h-4 w-4" />פרטיות</DropdownMenuItem>
              <DropdownMenuItem className="h-11 gap-2 text-destructive" onSelect={() => onAction("delete")}><Trash2 className="h-4 w-4" />מחיקה</DropdownMenuItem>
            </>
          )}
          {!canSetCover && !canEditItem && <DropdownMenuItem disabled className="h-11">רק מי שהעלה יכול לערוך</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}