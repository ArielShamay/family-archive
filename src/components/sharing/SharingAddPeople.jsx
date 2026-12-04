import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mail, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listGroups } from "@/lib/group-fns";
import { searchUsers } from "@/lib/people-search-fns";
import { inviteByEmail, setShare } from "@/lib/share-fns";
import { ROLE_LABEL } from "@/lib/access";

const ROLES = { owner: ["admin", "contributor", "viewer"], admin: ["contributor", "viewer"] };

export default function SharingAddPeople({ album, myRole, onShared }) {
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState([]);
  const [role, setRole] = useState("viewer");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const allowed = ROLES[myRole] || [];
  const { data: groups } = useQuery({ queryKey: ["groups"], queryFn: () => listGroups(), enabled: allowed.length > 0 });
  const { data: found } = useQuery({
    queryKey: ["user-search", term],
    queryFn: () => searchUsers({ data: { q: term } }),
    enabled: term.length >= 2,
  });

  if (!allowed.length) return null;

  const myGroups = (groups?.groups || []).filter((g) => !term || g.name.includes(term));
  const users = (found?.results || []).filter((u) => !picked.some((p) => p.type === "user" && p.id === u.id));
  const isPicked = (type, id) => picked.some((p) => p.type === type && p.id === id);
  const toggle = (type, id, name) =>
    setPicked((prev) =>
      prev.some((p) => p.type === type && p.id === id) ? prev.filter((p) => !(p.type === type && p.id === id)) : [...prev, { type, id, name }],
    );

  async function share() {
    setBusy(true);
    try {
      for (const item of picked) {
        await setShare({ data: { albumId: album.id, principalType: item.type, principalId: item.id, role } });
      }
      toast(`שותף עם ${picked.length === 1 ? picked[0].name : `${picked.length} נמענים`}`);
      setPicked([]);
      setQuery("");
      onShared?.();
    } catch (error) {
      toast.error(error?.message || "השיתוף נכשל");
    } finally {
      setBusy(false);
    }
  }

  async function invite() {
    setBusy(true);
    try {
      await inviteByEmail({ data: { albumId: album.id, email: term, role } });
      toast("ההזמנה נשלחה במייל");
      setQuery("");
      onShared?.();
    } catch (error) {
      toast.error(error?.message || "ההזמנה נכשלה");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2 border-t pt-3">
      <h3 className="px-1 text-[13px] font-medium text-muted-foreground">הוספת אנשים</h3>
      <div className="relative">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="שם, handle או אימייל"
          className="h-11 rounded-xl bg-card pr-9"
        />
      </div>

      {picked.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {picked.map((p) => (
            <button
              key={`${p.type}-${p.id}`}
              type="button"
              onClick={() => toggle(p.type, p.id, p.name)}
              className="rounded-full bg-primary/10 px-3 py-1 text-[13px] text-primary"
            >
              {p.name} ✕
            </button>
          ))}
        </div>
      )}

      <div className="max-h-64 space-y-1 overflow-y-auto">
        {myGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => toggle("group", group.id, group.name)}
            className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-right ${isPicked("group", group.id) ? "bg-accent" : "bg-card"}`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary"><Users className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{group.name}</span>
              <span className="block text-[12px] text-muted-foreground">{group.member_count} חברים · {group.myRoleLabel}</span>
            </span>
          </button>
        ))}

        {users.map((user) => (
          <button
            key={user.id}
            type="button"
            onClick={() => toggle("user", user.id, user.name || user.handle || "בן משפחה")}
            className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-right ${isPicked("user", user.id) ? "bg-accent" : "bg-card"}`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-[13px] font-semibold">
              {(user.name || "?").slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{user.name || "בן משפחה"}</span>
              {user.handle && <span className="block text-[12px] text-muted-foreground">@{user.handle}</span>}
            </span>
          </button>
        ))}

        {term.length >= 2 && found?.exactEmail && !users.length && (
          <button
            type="button"
            onClick={invite}
            disabled={busy}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-card px-3 text-right"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary"><Mail className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">הזמן במייל</span>
              <span className="block truncate text-[12px] text-muted-foreground">{term}</span>
            </span>
          </button>
        )}
      </div>

      {picked.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {allowed.map((option) => (
              <Button key={option} size="sm" variant={role === option ? "default" : "secondary"} onClick={() => setRole(option)}>
                {ROLE_LABEL[option]}
              </Button>
            ))}
          </div>
          <Button className="w-full" disabled={busy} onClick={share}>
            {busy ? "משתף…" : `שתף עם ${picked.length === 1 ? picked[0].name : `${picked.length} נמענים`}`}
          </Button>
        </div>
      )}
    </section>
  );
}