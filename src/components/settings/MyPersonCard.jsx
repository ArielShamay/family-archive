import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { GitBranch, Loader2, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { linkPersonToUser, listPeople } from "@/lib/people-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const NONE = "__none";

export default function MyPersonCard() {
  const { user, refresh } = useAuth();
  const { data: people = [] } = useQuery({ queryKey: ["people", "list"], queryFn: () => listPeople(), staleTime: 60 * 1000 });
  const [saving, setSaving] = useState(false);
  const current = people.find((p) => p.id === user?.person_id);

  async function pick(value) {
    setSaving(true);
    try {
      await linkPersonToUser({ data: { personId: value === NONE ? null : value } });
      await refresh();
      toast(value === NONE ? "הקישור לעץ הוסר" : "העץ יזהה אתכם מעכשיו");
    } catch {
      toast.error("לא הצלחתי לשמור");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
        <UserRoundCheck className="h-5 w-5 text-primary" />
        מי אני בעץ
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        קישור החשבון לאדם בעץ המשפחה מאפשר לראות את התמונות והקרובים שלכם במקום אחד.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select value={user?.person_id || NONE} onValueChange={pick} dir="rtl" disabled={saving}>
          <SelectTrigger className="h-12 min-w-52 rounded-md text-[16px]" aria-label="מי אני בעץ">
            <SelectValue placeholder={current ? current.name : "בחירת האדם"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>לא מקושר</SelectItem>
            {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {saving && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
        <Button variant="ghost" asChild className="h-12 rounded-md px-3 text-[16px]">
          <Link to="/tree"><GitBranch className="h-4 w-4" />העץ המשפחתי</Link>
        </Button>
      </div>
      {current && <p className="mt-2 text-sm text-muted-foreground">מקושר ל: {current.name}</p>}
    </section>
  );
}