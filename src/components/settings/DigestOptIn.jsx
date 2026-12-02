import { useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Switch } from "@/components/ui/switch";

export default function DigestOptIn() {
  const { user, refresh } = useAuth();
  const [on, setOn] = useState(!!user?.digest_opt_in);
  const [busy, setBusy] = useState(false);

  async function toggle(next) {
    setBusy(true);
    setOn(next);
    try {
      await base44.auth.updateMe({ digest_opt_in: next });
      await refresh();
      toast(next ? "תקבלו עדכון שבועי במייל" : "העדכון השבועי כובה");
    } catch {
      setOn(!next);
      toast.error("לא הצלחתי לשמור");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex items-center gap-4 rounded-lg border bg-card p-4">
      <Mail className="h-5 w-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">עדכון שבועי במייל</p>
        <p className="text-sm text-muted-foreground">סיכום קצר של מה שנוסף לארכיון, פעם בשבוע</p>
      </div>
      <Switch checked={on} onCheckedChange={toggle} disabled={busy} aria-label="עדכון שבועי במייל" />
    </section>
  );
}