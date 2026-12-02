import { useState } from "react";
import { UserMinus } from "lucide-react";
import { toast } from "sonner";
import { removeMember, setMemberRole } from "@/lib/server-fns";
import UserAvatar from "@/components/layout/UserAvatar";
import RoleSelect, { ROLES } from "@/components/family/RoleSelect";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function MembersList({ members, pending, onChanged }) {
  const [removing, setRemoving] = useState(null);

  async function changeRole(m, role) {
    await setMemberRole({ data: { userId: m.id, role } });
    toast(`${m.name} עכשיו ${ROLES[role].label}`);
    onChanged();
  }
  async function confirmRemove() {
    await removeMember({ data: removing.invite ? { inviteId: removing.id } : { userId: removing.id } });
    toast(removing.invite ? "ההזמנה בוטלה" : `${removing.name} הוסר/ה מהארכיון`);
    setRemoving(null);
    onChanged();
  }

  return (
    <section className="rounded-lg border bg-card">
      <h2 className="font-heading font-bold text-[22px] p-5 pb-2">בני המשפחה ({members.length})</h2>
      <ul className="divide-y">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <UserAvatar user={{ display_name: m.name }} className="h-10 w-10" />
            <span className="flex-1 min-w-40">
              <span className="block font-medium">{m.name}{m.isMe && " (אני)"}</span>
              <span className="block text-sm text-muted-foreground" dir="ltr">{m.email}</span>
            </span>
            <RoleSelect value={m.role} onChange={(r) => changeRole(m, r)} disabled={m.isMe} />
            {!m.isMe && (
              <button type="button" onClick={() => setRemoving(m)} className="h-12 px-3 rounded-md flex items-center gap-1 text-destructive hover:bg-secondary">
                <UserMinus className="h-5 w-5" />הסרה
              </button>
            )}
          </li>
        ))}
        {pending.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <span className="flex-1 min-w-40">
              <span className="block font-medium" dir="ltr">{p.email}</span>
              <span className="block text-sm text-muted-foreground">הוזמן/ה כ{ROLES[p.role]?.label} · ממתין להצטרפות</span>
            </span>
            <button type="button" onClick={() => setRemoving({ ...p, invite: true, name: p.email })} className="h-12 px-3 rounded-md text-destructive hover:bg-secondary">
              ביטול הזמנה
            </button>
          </li>
        ))}
      </ul>
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle>{removing?.invite ? "לבטל את ההזמנה?" : `להסיר את ${removing?.name}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.invite ? "הקישור שנשלח לא יוסיף אותו/ה לארכיון." : "הגישה לארכיון תיחסם. התמונות שהעלה/תה יישארו בארכיון."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-12">ביטול</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} className="h-12 bg-destructive text-destructive-foreground hover:bg-destructive/90">אישור</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}