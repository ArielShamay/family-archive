import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { weeklyRecipients, setWeeklyRecipient } from "@/lib/notify-fns";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";

export default function WeeklyQuestionCard() {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: ["weekly-recipients"], queryFn: () => weeklyRecipients() });
  const members = data?.members || [];

  async function toggle(member, on) {
    try {
      await setWeeklyRecipient({ data: { userId: member.id, on } });
      qc.invalidateQueries({ queryKey: ["weekly-recipients"] });
      toast(on ? `${member.name} יקבל את שאלת השבוע` : `${member.name} הוסר מהרשימה`);
    } catch {
      toast.error("רק מנהל יכול לשנות את הרשימה");
    }
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
        <Mail className="h-5 w-5 text-primary" />
        שאלת השבוע
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        בכל יום ראשון בשעה 9:00 נשלח מייל עם תמונה אחת ושאלה אחת למי שמסומן כאן. בחירת התמונה והשאלה נעשית אוטומטית מתוך התמונות שעדיין מחכות לסיפור.
      </p>
      {isPending ? (
        <Skeleton className="mt-3 h-24 rounded-md" />
      ) : (
        <ul className="mt-3 divide-y rounded-md border">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex-1">
                <span className="block text-[15px] font-medium">{m.name}</span>
                <span className="block text-[13px] text-muted-foreground">{m.email}</span>
              </span>
              <Switch checked={!!m.weekly_question} onCheckedChange={(v) => toggle(m, v)} aria-label={`שליחת שאלת השבוע ל${m.name}`} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}