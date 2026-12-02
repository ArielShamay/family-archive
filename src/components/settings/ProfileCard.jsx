import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useAvatarUrl } from "@/lib/queries";
import UserAvatar from "@/components/layout/UserAvatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const ROLE = { admin: "מנהל", contributor: "תורם", viewer: "צופה" };

export default function ProfileCard() {
  const { user, refresh } = useAuth();
  const avatar = useAvatarUrl(user?.avatar_uri);
  const [name, setName] = useState(user?.display_name || user?.full_name || "");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const role = user?.role === "admin" ? "admin" : user?.family_role || "contributor";

  async function save(patch) {
    setBusy(true);
    await base44.auth.updateMe(patch);
    await refresh();
    setBusy(false);
    toast("הפרופיל עודכן");
  }

  async function onAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
    save({ avatar_uri: file_uri });
  }

  return (
    <section className="rounded-lg border bg-card p-5 space-y-4">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => input.current?.click()} className="relative" aria-label="החלפת תמונת פרופיל">
          <UserAvatar user={user} url={avatar} className="h-20 w-20 text-2xl" />
          <span className="absolute -bottom-1 -left-1 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
            <Camera className="h-4 w-4" />
          </span>
        </button>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={onAvatar} />
        <div className="min-w-0">
          <p className="font-heading font-bold text-[22px] truncate">{user?.display_name || user?.full_name}</p>
          <p className="text-muted-foreground truncate" dir="ltr">{user?.email}</p>
          <span className="inline-block mt-1 rounded-full bg-accent text-accent-foreground px-3 py-0.5 text-sm font-medium">{ROLE[role]}</span>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="display-name">השם במשפחה</Label>
        <div className="flex gap-2">
          <Input id="display-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 text-[17px]" />
          <Button onClick={() => save({ display_name: name.trim() })} disabled={busy || !name.trim()} className="h-12 rounded-md">שמירה</Button>
        </div>
      </div>
    </section>
  );
}