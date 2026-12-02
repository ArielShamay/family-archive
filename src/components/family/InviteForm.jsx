import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { inviteMember } from "@/lib/server-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import RoleSelect from "@/components/family/RoleSelect";

export default function InviteForm({ onInvited }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contributor");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await inviteMember({ data: { email: email.trim(), role } });
      toast(`ההזמנה נשלחה אל ${email.trim()}`);
      setEmail("");
      onInvited();
    } catch {
      toast.error("לא הצלחנו לשלוח את ההזמנה. בדקו את כתובת האימייל.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border bg-card p-5 space-y-4">
      <h2 className="font-heading font-bold text-[22px]">הזמנת בן משפחה</h2>
      <div className="space-y-2">
        <Label htmlFor="invite-email">אימייל</Label>
        <Input id="invite-email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-12 text-[17px] text-left" />
      </div>
      <div className="space-y-2">
        <Label>הרשאה</Label>
        <RoleSelect value={role} onChange={setRole} />
      </div>
      <Button type="submit" disabled={busy || !email} className="h-12 w-full rounded-md text-[17px]">
        <Send className="h-5 w-5" />{busy ? "שולח..." : "שליחת הזמנה"}
      </Button>
    </form>
  );
}