import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Map, Images } from "lucide-react";
import EmptyState from "@/components/common/EmptyState";

export const Route = createFileRoute("/_authed/map")({
  component: MapPage,
  head: () => ({ meta: [{ title: "מפה · הארכיון המשפחתי" }] }),
});

function MapPage() {
  const navigate = useNavigate();
  return (
    <div className="py-5">
      <h1 className="font-heading font-bold text-[32px] mb-5">מפה</h1>
      <EmptyState
        icon={Map}
        title="המפה בדרך"
        text="בקרוב כל הטיולים והתמונות יופיעו כאן על מפת העולם, לפי המקום שבו צולמו."
        actionLabel="חזרה לאלבומים"
        actionIcon={Images}
        onAction={() => navigate({ to: "/" })}
      />
    </div>
  );
}