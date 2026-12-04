import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { restore } from "@/lib/mediaActions";
import { deleteMediaForever } from "@/lib/media-fns";
import TrashItem from "@/components/trash/TrashItem";
import EmptyState from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authed/trash")({
  component: TrashPage,
  head: () => ({ meta: [{ title: "סל מחזור · הארכיון המשפחתי" }] }),
});

function TrashPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(null);
  const isAdmin = user?.role === "admin";
  const { data, isPending } = useQuery({
    queryKey: ["media", "trash", user?.id],
    queryFn: () =>
      base44.entities.MediaItem.filter(
        { deleted_at: { $ne: null }, ...(isAdmin ? {} : { created_by_id: user.id }) },
        { sort: "-deleted_at", limit: 300 },
      ).then((p) => p.items),
    enabled: !!user,
  });
  const reload = () => {
    qc.invalidateQueries({ queryKey: ["media"] });
    qc.invalidateQueries({ queryKey: ["albums"] });
  };

  async function onRestore(item) {
    await restore([item]);
    toast("התמונה שוחזרה לאלבום");
    reload();
  }
  async function deleteForever() {
    await deleteMediaForever({ data: { ids: [deleting.id] } });
    toast("התמונה נמחקה לצמיתות");
    setDeleting(null);
    reload();
  }

  return (
    <div className="py-5 space-y-5">
      <div>
        <h1 className="font-heading font-bold text-[32px]">סל מחזור</h1>
        <p className="text-muted-foreground">תמונות שנמחקו נשמרות כאן 30 יום, ואז נמחקות אוטומטית.</p>
      </div>
      {isPending ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[3/4] rounded-lg" />)}
        </div>
      ) : !data.length ? (
        <EmptyState icon={Trash2} title="סל המחזור ריק" text="תמונות שתמחקו יחכו כאן 30 יום לפני שיימחקו לגמרי." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {data.map((m) => <TrashItem key={m.id} item={m} onRestore={onRestore} onDelete={setDeleting} />)}
        </div>
      )}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>למחוק לצמיתות?</AlertDialogTitle>
            <AlertDialogDescription>אי אפשר יהיה לשחזר את התמונה אחרי המחיקה.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-12">ביטול</AlertDialogCancel>
            <AlertDialogAction onClick={deleteForever} className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90">מחיקה לצמיתות</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}