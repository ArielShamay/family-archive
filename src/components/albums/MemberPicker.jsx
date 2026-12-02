import { Check, Circle as CircleIcon } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useCircles, useFamily } from "@/lib/queries";
import { normEmails } from "@/lib/visibility";
import UserAvatar from "@/components/layout/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function MemberPicker({ selected = [], onChange, circleIds = [], onCirclesChange, showCircles = true }) {
  const { user } = useAuth();
  const { data, isPending } = useFamily();
  const { data: circles = [] } = useCircles();
  const members = (data || []).filter((m) => m.email !== (user?.email || "").toLowerCase());
  const toggle = (email) => onChange(selected.includes(email) ? selected.filter((e) => e !== email) : [...selected, email]);

  function toggleCircle(circle) {
    const on = circleIds.includes(circle.id);
    const emails = normEmails(circle.member_emails);
    const nextEmails = on ? selected.filter((e) => !emails.includes(e)) : normEmails([...selected, ...emails]);
    const nextIds = on ? circleIds.filter((id) => id !== circle.id) : [...circleIds, circle.id];
    onCirclesChange?.(nextIds, nextEmails);
  }

  if (isPending) return <Skeleton className="h-14 w-full" />;

  return (
    <div className="space-y-3">
      {showCircles && circles.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-sm text-muted-foreground">מעגלים</p>
          <div className="flex flex-wrap gap-2">
            {circles.map((c) => {
              const on = circleIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCircle(c)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-[15px] font-medium transition-colors duration-150",
                    on ? "border-primary bg-accent text-accent-foreground" : "bg-card hover:bg-secondary",
                  )}
                >
                  <CircleIcon className="h-4 w-4" />
                  {c.name}
                  <span className="text-sm text-muted-foreground">{c.member_emails?.length || 0}</span>
                  {on && <Check className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {!members.length ? (
        <p className="px-1 text-sm text-muted-foreground">עוד אין בני משפחה נוספים. אפשר להזמין אותם מההגדרות.</p>
      ) : (
        <div className="divide-y rounded-md border bg-card">
          {members.map((m) => {
            const on = selected.includes(m.email);
            return (
              <button key={m.id} type="button" onClick={() => toggle(m.email)} className="flex min-h-14 w-full items-center gap-3 px-3 text-right">
                <UserAvatar user={{ display_name: m.name }} url={m.avatar_url} className="h-9 w-9 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{m.name}</span>
                  <span className="block truncate text-sm text-muted-foreground" dir="ltr">{m.email}</span>
                </span>
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-md border-2", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                  {on && <Check className="h-4 w-4" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}