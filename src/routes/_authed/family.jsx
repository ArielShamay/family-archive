import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { listMembers } from "@/lib/server-fns";
import InviteForm from "@/components/family/InviteForm";
import MembersList from "@/components/family/MembersList";
import EmptyState from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/family")({
  component: FamilyPage,
  head: () => ({ meta: [{ title: "ניהול משפחה · הארכיון המשפחתי" }] }),
});

function FamilyPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin";
  const { data, isPending } = useQuery({ queryKey: ["members"], queryFn: () => listMembers(), enabled: isAdmin });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["members"] });
    qc.invalidateQueries({ queryKey: ["family"] });
  };

  return (
    <div className="py-5 max-w-3xl space-y-5">
      <h1 className="font-heading font-bold text-[32px]">ניהול משפחה</h1>
      {!isAdmin ? (
        <EmptyState icon={ShieldAlert} title="המסך הזה למנהלים בלבד" text="רק מנהל הארכיון יכול להזמין בני משפחה ולשנות הרשאות." />
      ) : (
        <>
          <InviteForm onInvited={refresh} />
          {isPending ? <Skeleton className="h-64 rounded-lg" /> : <MembersList members={data.members} pending={data.pending} onChanged={refresh} />}
        </>
      )}
    </div>
  );
}