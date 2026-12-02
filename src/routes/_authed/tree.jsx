import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, GitBranch, Loader2, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { getTree, importGedcom } from "@/lib/people-fns";
import TreeCanvas from "@/components/people/TreeCanvas";
import PersonFormDialog from "@/components/people/PersonFormDialog";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/tree")({
  component: TreePage,
  head: () => ({ meta: [{ title: "העץ המשפחתי · הארכיון המשפחתי" }] }),
});

function TreePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: ["tree"], queryFn: () => getTree() });
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const file = useRef(null);

  async function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setImporting(true);
    try {
      const text = await f.text();
      const res = await importGedcom({ data: { text } });
      toast(`יובאו ${res.persons} אנשים ו-${res.relationships} קשרים`);
      qc.invalidateQueries({ queryKey: ["tree"] });
      qc.invalidateQueries({ queryKey: ["people"] });
    } catch {
      toast.error("הייבוא נכשל. ודאו שזה קובץ GEDCOM תקין.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="py-5 pb-10">
      <Link to="/" className="mb-2 inline-flex h-10 items-center gap-1 text-[15px] text-muted-foreground hover:text-foreground">
        <ChevronRight className="h-4 w-4" />
        חזרה לאלבומים
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 font-heading text-[32px] font-bold">
          <GitBranch className="h-7 w-7 text-primary" />
          העץ המשפחתי
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAdding(true)} className="h-11 rounded-md px-4 text-[15px]">
            <UserPlus className="h-4 w-4" />
            אדם חדש
          </Button>
          {user?.role === "admin" && (
            <>
              <input ref={file} type="file" accept=".ged,.txt,text/plain" className="hidden" onChange={onFile} />
              <Button variant="outline" onClick={() => file.current?.click()} disabled={importing} className="h-11 rounded-md px-4 text-[15px]">
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                ייבוא GEDCOM
              </Button>
            </>
          )}
        </div>
      </div>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        גוררים להזזה, גוללים או צובטים לשינוי גודל. לחיצה על אדם פותחת את הדף שלו.
      </p>

      <div className="mt-4">
        {isPending ? (
          <Skeleton className="h-[70vh] w-full rounded-lg" />
        ) : !data?.persons?.length ? (
          <EmptyState
            icon={GitBranch}
            title="העץ עוד ריק"
            text="אפשר להוסיף אדם ראשון, או לייבא קובץ GEDCOM אם כבר יש עץ במקום אחר."
            actionLabel="אדם חדש"
            actionIcon={UserPlus}
            onAction={() => setAdding(true)}
          />
        ) : (
          <TreeCanvas persons={data.persons} relationships={data.relationships} />
        )}
      </div>

      <PersonFormDialog
        open={adding}
        onOpenChange={setAdding}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["tree"] });
          qc.invalidateQueries({ queryKey: ["people"] });
        }}
      />
    </div>
  );
}