import { CornerDownLeft, Lock, UserCheck, Users } from "lucide-react";
import MemberPicker from "@/components/albums/MemberPicker";
import VisibilitySummary from "@/components/sharing/VisibilitySummary";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { v: "inherit", icon: CornerDownLeft, label: "כמו האלבום", hint: "הגדרות האלבום קובעות" },
  { v: "family", icon: Users, label: "כל המשפחה", hint: "כל מי שהוזמן לארכיון" },
  { v: "selected", icon: UserCheck, label: "אנשים נבחרים", hint: "רק מי שתבחרו" },
  { v: "private", icon: Lock, label: "רק אני", hint: "אף אחד אחר לא יראה" },
];

export default function VisibilityPicker({ value, emails = [], circleIds = [], onChange, includeInherit = false }) {
  const opts = includeInherit ? OPTIONS : OPTIONS.slice(1);
  return (
    <div className="space-y-2" role="radiogroup">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange({ visibility: o.v, allowed_emails: emails, allowed_circle_ids: circleIds })}
          className={cn(
            "flex min-h-14 w-full items-center gap-3 rounded-md border px-4 py-2 text-right transition-colors duration-150",
            value === o.v ? "border-primary bg-accent" : "bg-card hover:bg-secondary",
          )}
        >
          <o.icon className={cn("h-5 w-5 shrink-0", value === o.v ? "text-primary" : "text-muted-foreground")} />
          <span className="flex-1">
            <span className="block font-medium">{o.label}</span>
            <span className="block text-sm text-muted-foreground">{o.hint}</span>
          </span>
        </button>
      ))}
      {value === "selected" && (
        <MemberPicker
          selected={emails}
          circleIds={circleIds}
          onChange={(e) => onChange({ visibility: "selected", allowed_emails: e, allowed_circle_ids: circleIds })}
          onCirclesChange={(ids, e) => onChange({ visibility: "selected", allowed_emails: e, allowed_circle_ids: ids })}
        />
      )}
      {value !== "inherit" && <VisibilitySummary visibility={value} emails={emails} />}
    </div>
  );
}