import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FolderPlus, Plus } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { canContribute, useAlbumMeta, useTopAlbums } from "@/lib/queries";
import AlbumCard from "@/components/albums/AlbumCard";
import AlbumGridSkeleton from "@/components/albums/AlbumGridSkeleton";
import AlbumFormSheet from "@/components/albums/AlbumFormSheet";
import ArchiveTimeline from "@/components/timeline/ArchiveTimeline";
import OnThisDayCard from "@/components/timeline/OnThisDayCard";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/")({
  component: AlbumsHome,
  head: () => ({ meta: [{ title: "אלבומים · הארכיון המשפחתי" }] }),
});

const TAB = "h-11 px-4 rounded-sm text-[16px] font-medium transition-colors duration-150";

function AlbumsHome() {
  const { user } = useAuth();
  const [view, setView] = useState("albums");
  const [sort, setSort] = useState("activity");
  const [open, setOpen] = useState(false);
  const { data, isPending } = useTopAlbums(sort);
  const meta = useAlbumMeta((data || []).map((a) => a.id));
  const canAdd = canContribute(user);

  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <h1 className="font-heading font-bold text-[32px]">אלבומים</h1>
        <div className="flex items-center gap-2">
          {view === "albums" && (
            <Select value={sort} onValueChange={setSort} dir="rtl">
              <SelectTrigger className="h-12 w-auto min-w-44 rounded-md text-[16px]" aria-label="מיון">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="activity">לפי פעילות אחרונה</SelectItem>
                <SelectItem value="name">לפי שם</SelectItem>
                <SelectItem value="date">לפי תאריך</SelectItem>
              </SelectContent>
            </Select>
          )}
          {canAdd && view === "albums" && (
            <Button onClick={() => setOpen(true)} className="hidden lg:inline-flex h-12 px-5 rounded-md text-[16px] [&_svg]:size-5">
              <Plus />אלבום חדש
            </Button>
          )}
        </div>
      </div>

      <OnThisDayCard />

      <div className="mb-5 inline-flex rounded-md border bg-card p-1" role="tablist" aria-label="תצוגת הארכיון">
        <button
          type="button"
          role="tab"
          aria-selected={view === "albums"}
          onClick={() => setView("albums")}
          className={`${TAB} ${view === "albums" ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
        >
          אלבומים
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "timeline"}
          onClick={() => setView("timeline")}
          className={`${TAB} ${view === "timeline" ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
        >
          ציר זמן
        </button>
      </div>

      {view === "timeline" ? (
        <ArchiveTimeline />
      ) : isPending ? (
        <AlbumGridSkeleton />
      ) : !data.length ? (
        <EmptyState
          icon={FolderPlus}
          title="עוד אין כאן אלבומים"
          text="פותחים אלבום לטיול, למקום או לתקופה, ומוסיפים אליו תמונות מהגלריה."
          actionLabel={canAdd ? "אלבום חדש" : undefined}
          actionIcon={Plus}
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-x-4 gap-y-6">
          {data.map((a) => <AlbumCard key={a.id} album={a} meta={meta?.[a.id]} />)}
        </div>
      )}

      {canAdd && view === "albums" && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="lg:hidden fixed z-30 bottom-20 left-4 h-14 px-5 rounded-full bg-primary text-primary-foreground shadow-float flex items-center gap-2 font-medium text-[17px]"
        >
          <Plus className="h-6 w-6" />אלבום חדש
        </button>
      )}
      <AlbumFormSheet open={open} onOpenChange={setOpen} />
    </div>
  );
}