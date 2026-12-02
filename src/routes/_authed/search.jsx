import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Images, Search } from "lucide-react";
import EmptyState from "@/components/common/EmptyState";

export const Route = createFileRoute("/_authed/search")({
  component: SearchPage,
  head: () => ({ meta: [{ title: "חיפוש · הארכיון המשפחתי" }] }),
});

function SearchPage() {
  const navigate = useNavigate();
  return (
    <div className="py-5">
      <h1 className="font-heading font-bold text-[32px] mb-5">חיפוש</h1>
      <EmptyState
        icon={Search}
        title="החיפוש יגיע בקרוב"
        text="בהמשך אפשר יהיה לחפש לפי אנשים, מקומות, תאריכים וכיתובים."
        actionLabel="חזרה לאלבומים"
        actionIcon={Images}
        onAction={() => navigate({ to: "/" })}
      />
    </div>
  );
}