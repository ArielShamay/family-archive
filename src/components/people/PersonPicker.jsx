import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, UserPlus } from "lucide-react";
import { listPeople } from "@/lib/people-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PersonFormDialog from "@/components/people/PersonFormDialog";

const years = (p) => {
  const b = p.birth_date ? String(p.birth_date).slice(0, 4) : "";
  const d = p.death_date ? String(p.death_date).slice(0, 4) : "";
  if (!b && !d) return "";
  return `${b || "?"}–${d || ""}`.replace(/–$/, "");
};

export default function PersonPicker({ open, onOpenChange, onPick, suggestions = [], excludeIds = [], title = "בחירת אדם" }) {
  const { data: people = [], isLoading, refetch } = useQuery({
    queryKey: ["people", "list"],
    queryFn: () => listPeople(),
    enabled: open,
    staleTime: 60 * 1000,
  });
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => {
    const text = q.trim().toLowerCase();
    return people
      .filter((p) => !excludeIds.includes(p.id))
      .filter((p) => !text || p.name.toLowerCase().includes(text))
      .slice(0, 60);
  }, [people, q, excludeIds]);

  const suggested = suggestions
    .map((s) => ({ ...s, person: people.find((p) => p.id === s.id) }))
    .filter((s) => s.person && !excludeIds.includes(s.id));

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">{title}</DialogTitle>
            <DialogDescription>אפשר לחפש לפי שם, או להוסיף אדם חדש לעץ המשפחה.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם" className="h-12 pr-9 text-[16px]" autoFocus />
          </div>

          <div className="max-h-[45vh] overflow-y-auto rounded-md border">
            {isLoading ? (
              <div className="flex h-24 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : (
              <>
                {!!suggested.length && !q && (
                  <p className="border-b bg-secondary/60 px-3 py-2 text-[13px] text-muted-foreground">כבר תויגו באלבום הזה</p>
                )}
                {(q ? list : [...suggested.map((s) => s.person), ...list.filter((p) => !suggested.some((s) => s.id === p.id))]).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onPick(p);
                      setQ("");
                      onOpenChange(false);
                    }}
                    className="flex w-full items-center gap-3 border-b px-3 py-3 text-right last:border-b-0 hover:bg-secondary"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground">
                      {(p.first_name || "?").slice(0, 1)}
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">{p.name}</span>
                      {years(p) && <span className="block text-sm text-muted-foreground">{years(p)}</span>}
                    </span>
                  </button>
                ))}
                {!list.length && !suggested.length && <p className="p-4 text-[15px] text-muted-foreground">לא נמצאו אנשים. אפשר להוסיף אחד חדש.</p>}
              </>
            )}
          </div>

          <Button variant="outline" className="h-12 rounded-md text-[16px]" onClick={() => setCreating(true)}>
            <UserPlus className="h-5 w-5" />
            אדם חדש
          </Button>
        </DialogContent>
      </Dialog>

      <PersonFormDialog
        open={creating}
        onOpenChange={setCreating}
        initialName={q}
        onSaved={async (person) => {
          setCreating(false);
          await refetch();
          if (person) {
            onPick(person);
            setQ("");
            onOpenChange(false);
          }
        }}
      />
    </>
  );
}