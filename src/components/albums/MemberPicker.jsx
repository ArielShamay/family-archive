import { Check } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useFamily } from "@/lib/queries";
import UserAvatar from "@/components/layout/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function MemberPicker({ selected = [], onChange }) {
  const { user } = useAuth();
  const { data, isPending } = useFamily();
  const members = (data || []).filter((m) => m.email !== (user?.email || "").toLowerCase());
  const toggle = (email) => onChange(selected.includes(email) ? selected.filter((e) => e !== email) : [...selected, email]);

  if (isPending) return <Skeleton className="h-14 w-full" />;
  if (!members.length) return <p className="text-sm text-muted-foreground px-1">עוד אין בני משפחה נוספים. אפשר להזמין אותם מההגדרות.</p>;
  return (
    <div className="rounded-md border bg-card divide-y">
      {members.map((m) => {
        const on = selected.includes(m.email);
        return (
          <button key={m.id} type="button" onClick={() => toggle(m.email)} className="w-full flex items-center gap-3 min-h-14 px-3 text-right">
            <UserAvatar user={{ display_name: m.name }} url={m.avatar_url} className="h-9 w-9 text-sm" />
            <span className="flex-1 min-w-0">
              <span className="block font-medium truncate">{m.name}</span>
              <span className="block text-sm text-muted-foreground truncate" dir="ltr">{m.email}</span>
            </span>
            <span className={cn("h-6 w-6 rounded-md border-2 flex items-center justify-center", on ? "bg-primary border-primary text-primary-foreground" : "border-input")}>
              {on && <Check className="h-4 w-4" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}