import { ArrowDownUp } from "lucide-react";
import { Switch } from "@/components/ui/switch";

export default function AlbumToolbar({ showSubToggle, includeSubs, onIncludeSubs, order, onOrder, total }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mt-6 mb-1">
      <h2 className="font-heading font-bold text-[22px]">תמונות <span className="text-base font-normal text-muted-foreground">{total || ""}</span></h2>
      <div className="flex flex-wrap items-center gap-2">
        {showSubToggle && (
          <label className="flex items-center gap-2 min-h-12 px-3 rounded-md bg-card border">
            <Switch checked={includeSubs} onCheckedChange={onIncludeSubs} />
            <span className="text-[15px]">הצג גם תמונות מתתי-האלבומים</span>
          </label>
        )}
        <button type="button" onClick={() => onOrder(order === "asc" ? "desc" : "asc")} className="min-h-12 px-3 rounded-md bg-card border flex items-center gap-2 text-[15px]">
          <ArrowDownUp className="h-5 w-5" />
          {order === "asc" ? "מהישן לחדש" : "מהחדש לישן"}
        </button>
      </div>
    </div>
  );
}