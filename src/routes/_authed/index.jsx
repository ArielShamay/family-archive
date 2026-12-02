import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { FolderPlus, MapPin, Plus, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { canContribute, useAlbumMeta, useTopAlbums } from "@/lib/queries";
import AlbumCard from "@/components/albums/AlbumCard";
import AlbumGridSkeleton from "@/components/albums/AlbumGridSkeleton";
import AlbumFormSheet from "@/components/albums/AlbumFormSheet";
import ArchiveTimeline from "@/components/timeline/ArchiveTimeline";
import OnThisDayCard from "@/components/timeline/OnThisDayCard";
import EmptyState from "@/components/common/EmptyState";
import SkyHeader from "@/components/summer/SkyHeader";
import KineticTitle from "@/components/summer/KineticTitle";
import WaveDivider from "@/components/summer/WaveDivider";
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
    <div className="pb-10 pt-3">
      <SkyHeader tod={tod}>
        <p className="text-[13px] font-medium uppercase tracking-wide opacity-70">הקיץ של המשפחה</p>
        <KineticTitle
          text={greetingFor(firstNameOf(user), tod)}
          className="mt-1 text-[30px] leading-tight md:text-[44px]"
        />
        <p className="mt-2 max-w-md text-[15px] opacity-85">
          כל הזיכרונות שלנו, עם הים, השמש והסיפורים שמאחוריהם.
        </p>
      </SkyHeader>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OnThisDayCard />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Link to="/map" className="group relative overflow-hidden rounded-3xl border border-border/60 shadow-polaroid">
            <Image src={SCENES.galilee} alt="" fittingType="fill" className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" />
            <div className="relative flex min-h-[104px] flex-col justify-end bg-gradient-to-t from-black/60 via-black/20 to-transparent p-4 text-white">
              <MapPin className="mb-1 h-5 w-5" />
              <span className="font-display text-[18px]">המפה</span>
              <span className="text-[12px] opacity-85">כל המקומות של המשפחה</span>
            </div>
          </Link>
          <Link to="/tree" className="relative flex min-h-[104px] flex-col justify-end overflow-hidden rounded-3xl bg-sea-grad p-4 text-white shadow-sea-glow">
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent" />
            <Users className="relative mb-1 h-5 w-5" />
            <span className="relative font-display text-[18px]">אנשים</span>
            <span className="relative text-[12px] opacity-90">עץ המשפחה</span>
          </Link>
        </div>
      </div>

      <WaveDivider className="my-5" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="glass inline-flex rounded-full p-1" role="tablist" aria-label="תצוגת הארכיון">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              onClick={() => setView(v.key)}
              className="relative h-10 rounded-full px-5 text-[15px] font-medium"
            >
              {view === v.key && (
                <motion.span layoutId="home-tab" className="absolute inset-0 rounded-full bg-golden-hour shadow-sun" transition={{ type: "spring", stiffness: 320, damping: 22 }} />
              )}
              <span className={`relative ${view === v.key ? "text-ink" : "text-muted-foreground"}`}>{v.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {view === "albums" && (
            <Select value={sort} onValueChange={setSort} dir="rtl">
              <SelectTrigger className="h-11 w-auto min-w-44 rounded-full border-border/70 bg-card text-[15px]" aria-label="מיון">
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
            <Button onClick={() => setOpen(true)} className="hidden h-11 rounded-full px-5 text-[15px] [&_svg]:size-5 lg:inline-flex">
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
          <EmptyState
            icon={FolderPlus}
            image={SCENES.picnic}
            title="עוד אין כאן אלבומים"
            text="פותחים אלבום לטיול, למקום או לתקופה, ומוסיפים אליו תמונות מהגלריה."
            actionLabel={canAdd ? "אלבום חדש" : undefined}
            actionIcon={Plus}
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {data.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 12) * 0.04, duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <AlbumCard album={a} meta={meta?.[a.id]} />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {canAdd && view === "albums" && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 left-4 z-30 flex h-14 items-center gap-2 rounded-full bg-golden-hour px-5 text-[17px] font-semibold text-ink shadow-sun lg:hidden"
        >
          <Plus className="h-6 w-6" />אלבום חדש
        </button>
      )}
      <AlbumFormSheet open={open} onOpenChange={setOpen} />
    </div>
  );
}