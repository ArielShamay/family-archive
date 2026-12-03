import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { MapPin, Plus } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { canContribute, useAlbumMeta, useTopAlbums } from "@/lib/queries";
import AlbumCard from "@/components/albums/AlbumCard";
import AlbumGridSkeleton from "@/components/albums/AlbumGridSkeleton";
import AlbumFormSheet from "@/components/albums/AlbumFormSheet";
import ArchiveTimeline from "@/components/timeline/ArchiveTimeline";
import OnThisDayCard from "@/components/timeline/OnThisDayCard";
import EmptyArchive from "@/components/home/EmptyArchive";
import PeopleTile from "@/components/home/PeopleTile";
import KineticTitle from "@/components/summer/KineticTitle";
import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";
import { firstNameOf, greetingFor, useTimeOfDay } from "@/lib/summer";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/")({
  component: AlbumsHome,
  head: () => ({ meta: [{ title: "אלבומים · הארכיון המשפחתי" }] }),
});

const VIEWS = [
  { key: "albums", label: "אלבומים" },
  { key: "timeline", label: "ציר זמן" },
];

function AlbumsHome() {
  const { user } = useAuth();
  const [view, setView] = useState("albums");
  const [sort, setSort] = useState("activity");
  const [open, setOpen] = useState(false);
  const { data, isPending } = useTopAlbums(sort);
  const meta = useAlbumMeta((data || []).map((a) => a.id));
  const canAdd = canContribute(user);
  const tod = useTimeOfDay();

  return (
    <div className="pb-10 pt-2">
      <header className="pb-5 pt-2">
        <p className="text-[13px] font-medium uppercase tracking-[0.04em] text-muted-foreground">הקיץ של המשפחה</p>
        <KineticTitle
          text={greetingFor(firstNameOf(user), tod)}
          className="mt-1 text-[34px] font-bold leading-[1.1] tracking-[-0.02em] md:text-[44px]"
        />
        <p className="mt-1.5 max-w-md text-[15px] text-muted-foreground">
          כל הזיכרונות שלנו, עם הים, השמש והסיפורים שמאחוריהם.
        </p>
      </header>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OnThisDayCard />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Link to="/map" className="group relative overflow-hidden rounded-2xl border border-border/60">
            <Image src={SCENES.galilee} alt="" fittingType="fill" className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" />
            <div className="relative flex min-h-[104px] flex-col justify-end bg-gradient-to-t from-black/60 via-black/20 to-transparent p-4 text-white">
              <MapPin className="mb-1 h-5 w-5" />
              <span className="font-display text-[18px]">המפה</span>
              <span className="text-[12px] opacity-85">כל המקומות של המשפחה</span>
            </div>
          </Link>
          <PeopleTile />
        </div>
      </div>

      <div className="h-6" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] bg-secondary p-0.5" role="tablist" aria-label="תצוגת הארכיון">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              onClick={() => setView(v.key)}
              className="relative h-10 min-w-[88px] rounded-[8px] px-4 text-[13px] font-semibold"
            >
              {view === v.key && (
                <motion.span layoutId="home-tab" className="absolute inset-0 rounded-[8px] bg-card shadow-sm" transition={{ type: "spring", stiffness: 400, damping: 34 }} />
              )}
              <span className={`relative ${view === v.key ? "text-foreground" : "text-muted-foreground"}`}>{v.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {view === "albums" && (
            <Select value={sort} onValueChange={setSort} dir="rtl">
              <SelectTrigger className="h-10 w-auto min-w-40 rounded-[10px] border-0 bg-secondary text-[15px] font-medium" aria-label="מיון">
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
            <Button onClick={() => setOpen(true)} className="hidden h-10 rounded-[10px] px-4 text-[15px] [&_svg]:size-[18px] lg:inline-flex">
              <Plus />אלבום חדש
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5">
        {view === "timeline" ? (
          <ArchiveTimeline />
        ) : isPending ? (
          <AlbumGridSkeleton />
        ) : !data.length ? (
          <EmptyArchive canAdd={canAdd} onAdd={() => setOpen(true)} />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {data.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 12) * 0.03, duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
              >
                <AlbumCard album={a} meta={meta?.[a.id]} />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Hidden while the empty state shows its own button; always 16px clear of the tab bar. */}
      {canAdd && view === "albums" && (data?.length ?? 0) > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[calc(var(--tabs-h)+env(safe-area-inset-bottom)+16px)] left-4 z-30 flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-[17px] font-semibold text-primary-foreground shadow-lg lg:hidden"
        >
          <Plus className="h-6 w-6" />אלבום חדש
        </button>
      )}
      <AlbumFormSheet open={open} onOpenChange={setOpen} />
    </div>
  );
}