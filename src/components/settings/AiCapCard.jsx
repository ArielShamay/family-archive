import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { aiSetCap, aiUsage } from "@/lib/ai-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function AiCapCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["ai", "usage"], queryFn: () => aiUsage() });
  const [cap, setCap] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setCap(String(data.cap));
  }, [data?.cap]);

  if (user?.role !== "admin") return null;

  async function save() {
    const value = Number(cap);
    if (!Number.isFinite(value) || value < 0) return toast.error("צריך מספר תקין");
    setSaving(true);
    try {
      await aiSetCap({ data: { cap: Math.round(value) } });
      qc.invalidateQueries({ queryKey: ["ai"] });
      toast("המכסה החודשית עודכנה");
    } catch {
      toast.error("לא הצלחתי לשמור");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
        <Sparkles className="h-5 w-5 text-primary" />
        ניתוח AI
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        כל תמונה שמנותחת צורכת {data?.creditsPerPhoto ?? 1} קרדיט. נוצלו {data?.used ?? 0} מתוך {data?.cap ?? 200} החודש.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="ai-cap">מכסה חודשית (תמונות)</Label>
          <Input
            id="ai-cap"
            type="number"
            inputMode="numeric"
            min={0}
            value={cap}
            onChange={(e) => setCap(e.target.value)}
            className="h-12 w-32 rounded-md text-[16px]"
          />
        </div>
        <Button onClick={save} disabled={saving} className="h-12 rounded-md px-5 text-[16px]">שמירה</Button>
      </div>
    </section>
  );
}