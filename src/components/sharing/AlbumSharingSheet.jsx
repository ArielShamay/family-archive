import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Crown, LogOut, ShieldCheck, Trash2, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { leaveAlbum, listShares, removeShare, setShare, transferOwnership } from "@/lib/share-fns";
import { ROLE_LABEL } from "@/lib/access";
import SharingAddPeople from "@/components/sharing/SharingAddPeople";

const BADGE = {
  owner: "bg-accent text-accent-foreground",
  admin: "bg-destructive/10 text-destructive",
  contributor: "bg-primary/10 text-primary",
  viewer: "bg-secondary text-muted-foreground",
};

const GRANTABLE = { owner: ["admin", "contributor", "viewer"], admin: ["contributor", "viewer"] };

function RoleChip({ role }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${BADGE[role] || BADGE.viewer}`}>
      {ROLE_LABEL[role] || role}
    </span>
  );
}

function PersonRow({ person, mine, busy, onRole, onRemove }) {
  const [open, setOpen] = useState(false);
  const canEdit = mine !== "owner" && person.role !== "owner" && (GRANTABLE[mine] || []).length > 0;
  return (
    <div className="rounded-xl bg-card">
      <button
        type="button"
        disabled={!canEdit}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[52px] w-full items-center gap-3 px-3 text-right"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-[15px] font-semibold">
          {(person.name || "?").slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{person.name || "בן משפחה"}</span>
          <span className="block truncate text-[13px] text-muted-foreground">
            {person.source && person.source !== "direct" ? `דרך ${person.source}` : "הרשאה ישירה"}
          </span>
        </span>
        <RoleChip role={person.role} />
        {canEdit && <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && canEdit && (
        <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2">
          {GRANTABLE[mine].map((role) => (
            <Button
              key={role}
              size="sm"
              variant={role === person.role ? "default" : "secondary"}
              disabled={busy || role === person.role}
              onClick={() => onRole(role)}
            >
              {ROLE_LABEL[role]}
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={onRemove}>
            <UserMinus className="h-4 w-4" />הסרה
          </Button>
        </div>
      )}
    </div>
  );
}

export default function AlbumSharingSheet({ open, onOpenChange, album, onDelete }) {
  const qc = useQueryClient();
  const [expandedGroup, setExpandedGroup] = useState(null);
  const [transfer, setTransfer] = useState(false);

  const { data, isPending } = useQuery({
    queryKey: ["shares", album?.id],
    queryFn: () => listShares({ data: { albumId: album.id } }),
    enabled: !!open && !!album?.id,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["shares", album.id] });
    qc.invalidateQueries({ queryKey: ["albums"] });
    qc.invalidateQueries({ queryKey: ["media"] });
  };
  const run = (fn, message) =>
    fn()
      .then(() => {
        toast(message);
        refresh();
      })
      .catch((error) => toast.error(error?.message || "הפעולה נכשלה"));

  const changeRole = useMutation({
    mutationFn: ({ principalType, principalId, role }) =>
      setShare({ data: { albumId: album.id, principalType, principalId, role } }),
    onSuccess: () => {
      toast("התפקיד עודכן");
      refresh();
    },
    onError: (error) => toast.error(error?.message || "העדכון נכשל"),
  });

  const people = data?.people || [];
  const groups = (data?.shares || []).filter((s) => s.kind === "group");
  const mine = data?.myRole;
  const directOf = (id) => (data?.shares || []).find((s) => s.kind === "user" && s.id === id);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto">
        <SheetHeader className="text-right">
          <SheetTitle>שיתוף · {album?.name}</SheetTitle>
          <SheetDescription>מי רואה את האלבום, ומה כל אחד יכול לעשות בו.</SheetDescription>
        </SheetHeader>

        {isPending ? (
          <p className="py-6 text-center text-sm text-muted-foreground">טוען…</p>
        ) : (
          <div className="space-y-5 pb-2">
            <section className="space-y-1">
              {people.map((person) => {
                const direct = directOf(person.id);
                return (
                  <PersonRow
                    key={person.id}
                    person={person}
                    mine={mine}
                    busy={changeRole.isPending}
                    onRole={(role) => changeRole.mutate({ principalType: "user", principalId: person.id, role })}
                    onRemove={() => {
                      if (!window.confirm(`להסיר את ${person.name || "בן המשפחה"} מהאלבום?`)) return;
                      run(() => removeShare({ data: { albumId: album.id, principalType: "user", principalId: person.id } }), "ההרשאה הוסרה");
                    }}
                    data-direct={!!direct}
                  />
                );
              })}
            </section>

            {groups.length > 0 && (
              <section className="space-y-1">
                <h3 className="px-1 text-[13px] font-medium text-muted-foreground">קבוצות</h3>
                {groups.map((group) => (
                  <div key={group.id} className="rounded-xl bg-card">
                    <button
                      type="button"
                      onClick={() => setExpandedGroup((v) => (v === group.id ? null : group.id))}
                      className="flex min-h-[52px] w-full items-center gap-3 px-3 text-right"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary">
                        <Users className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{group.name}</span>
                        <span className="block text-[13px] text-muted-foreground">{group.count} חברים</span>
                      </span>
                      <RoleChip role={group.role} />
                      <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expandedGroup === group.id ? "rotate-180" : ""}`} />
                    </button>
                    {expandedGroup === group.id && (
                      <div className="space-y-1 border-t px-3 py-2">
                        {(group.members || []).map((name, i) => (
                          <p key={`${name}-${i}`} className="text-[14px] text-muted-foreground">{name}</p>
                        ))}
                        {GRANTABLE[mine]?.length > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() =>
                              run(
                                () => removeShare({ data: { albumId: album.id, principalType: "group", principalId: group.id } }),
                                "הקבוצה הוסרה מהאלבום",
                              )
                            }
                          >
                            <UserMinus className="h-4 w-4" />הסרת הקבוצה
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}

            {data?.pending?.length > 0 && (
              <section className="space-y-1">
                <h3 className="px-1 text-[13px] font-medium text-muted-foreground">ממתינים להצטרפות</h3>
                {data.pending.map((row) => (
                  <div key={row.id} className="flex min-h-[48px] items-center gap-3 rounded-xl bg-card px-3">
                    <span className="min-w-0 flex-1 truncate text-[14px]">{row.email}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[12px]">ממתין</span>
                    <RoleChip role={row.role} />
                  </div>
                ))}
              </section>
            )}

            <SharingAddPeople album={album} myRole={mine} onShared={refresh} />

            <section className="space-y-2 border-t pt-3">
              {mine === "owner" && (
                <>
                  <Button variant="secondary" className="w-full justify-start" onClick={() => setTransfer((v) => !v)}>
                    <Crown className="h-4 w-4" />העברת בעלות
                  </Button>
                  {transfer && (
                    <div className="space-y-1 rounded-xl bg-card p-2">
                      {people.filter((p) => p.role !== "owner").map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-right text-[15px] hover:bg-secondary"
                          onClick={() => {
                            if (!window.confirm(`להעביר את האלבום ל${p.name}? התפקיד שלך יהפוך למנהל.`)) return;
                            run(() => transferOwnership({ data: { albumId: album.id, userId: p.id } }), "הבעלות הועברה");
                            setTransfer(false);
                          }}
                        >
                          <ShieldCheck className="h-4 w-4" />{p.name || "בן משפחה"}
                        </button>
                      ))}
                      {people.length <= 1 && <p className="px-2 py-1 text-[13px] text-muted-foreground">אין עדיין למי להעביר.</p>}
                    </div>
                  )}
                  <Button variant="ghost" className="w-full justify-start text-destructive" onClick={() => onDelete?.()}>
                    <Trash2 className="h-4 w-4" />מחיקת האלבום
                  </Button>
                </>
              )}
              {mine && mine !== "owner" && (
                <Button
                  variant="ghost"
                  className="w-full justify-start text-destructive"
                  onClick={() => run(() => leaveAlbum({ data: { albumId: album.id } }), "עזבת את האלבום")}
                >
                  <LogOut className="h-4 w-4" />עזיבת האלבום
                </Button>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}