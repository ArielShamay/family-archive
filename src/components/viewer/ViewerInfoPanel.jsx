import { lazy, Suspense, useEffect, useState } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { Calendar, Folder, Lock, MapPin, Upload, UserRoundPlus, Users, X } from "lucide-react";
import { motion } from "framer-motion";
import { updateMediaMany } from "@/lib/media-fns";
import { useAllAlbums, useFamily } from "@/lib/queries";
import { fullDate, SOURCE_LABEL, VIS_LABEL } from "@/lib/format";
import AiSuggestionCard from "@/components/ai/AiSuggestionCard";
import StoryList from "@/components/stories/StoryList";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const StaticMapThumb = lazy(() => import("@/components/places/StaticMapThumb"));

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-3">
      <Icon className="h-5 w-5 mt-0.5 text-muted-foreground shrink-0" />
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div>{children}</div>
      </div>
    </div>
  );
}

export default function ViewerInfoPanel({ item, album, canEditItem, tags = [], canTag, onTag, onClose, onPatched }) {
  const { data: albums } = useAllAlbums();
  const { data: family } = useFamily();
  const [caption, setCaption] = useState(item.caption || "");
  const [saving, setSaving] = useState(false);
  useEffect(() => setCaption(item.caption || ""), [item.id, item.caption]);

  const names = [item.album_id, ...(item.extra_album_ids || [])].map((id) => albums?.find((a) => a.id === id)?.name).filter(Boolean);
  const uploader = family?.find((m) => m.id === (item.uploader_id || item.created_by_id));
  const vis = item.effective_visibility || "private";
  const place = item.gps_lat != null ? `${item.gps_lat.toFixed(4)}, ${item.gps_lng.toFixed(4)} (מהמצלמה)` : album?.place_name;

  async function save() {
    setSaving(true);
    await updateMediaMany({ data: { items: [{ id: item.id, caption }] } });
    onPatched({ caption });
    setSaving(false);
  }

  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="absolute z-20 bottom-0 inset-x-0 md:inset-x-auto md:left-4 md:bottom-4 md:w-96 max-h-[70vh] overflow-y-auto rounded-t-lg md:rounded-lg bg-card text-card-foreground p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      dir="rtl"
    >
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-heading font-bold text-[22px]">פרטים</h2>
        <button type="button" onClick={onClose} className="h-12 w-12 flex items-center justify-center rounded-md hover:bg-secondary" aria-label="סגירת הפרטים">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="divide-y">
        <Row icon={Calendar} label="תאריך">
          {fullDate(item.taken_at)}
          <span className="block text-sm text-muted-foreground">{SOURCE_LABEL[item.taken_at_source] || ""}</span>
        </Row>
        {place && (
          <Row icon={MapPin} label="מקום">
            {place}
            {item.gps_lat != null && item.gps_lng != null && (
              <ClientOnly fallback={<div className="mt-2 h-32 rounded-md bg-secondary" />}>
                <Suspense fallback={<div className="mt-2 h-32 animate-pulse rounded-md bg-secondary" />}>
                  <StaticMapThumb lat={item.gps_lat} lng={item.gps_lng} />
                </Suspense>
              </ClientOnly>
            )}
          </Row>
        )}
        <Row icon={Folder} label={names.length > 1 ? "אלבומים" : "אלבום"}>{names.join(", ") || "—"}</Row>
        <Row icon={Upload} label="הועלה על ידי">{uploader?.name || "בן משפחה"}</Row>
        <Row icon={vis === "family" ? Users : Lock} label="מי רואה">{VIS_LABEL[vis]}</Row>
        <Row icon={UserRoundPlus} label="אנשים בתמונה">
          {tags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Link
                  key={t.id}
                  to="/people/$personId"
                  params={{ personId: t.person_id }}
                  className="inline-flex h-8 items-center rounded-full bg-secondary px-2.5 text-[14px] hover:bg-accent"
                >
                  {t.name}
                </Link>
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground">עוד לא תויגו אנשים</span>
          )}
          {canTag && (
            <Button variant="ghost" onClick={onTag} className="mt-1 h-10 rounded-md px-2 text-[15px]">
              <UserRoundPlus className="h-4 w-4" />
              תייג אנשים
            </Button>
          )}
        </Row>
      </div>

      {item.ai_status === "pending" && canEditItem && (
        <div className="pt-3">
          <AiSuggestionCard
            item={item}
            compact
            onDone={(updated) => {
              if (!updated) return onPatched({ ai_status: "skipped" });
              onPatched({ caption: updated.caption, taken_at: updated.taken_at, taken_at_source: updated.taken_at_source, ai_status: "approved" });
            }}
          />
        </div>
      )}

      <div className="pt-3 space-y-2">
        <div className="text-sm text-muted-foreground">כיתוב</div>
        {canEditItem ? (
          <>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="מה קורה בתמונה?" className="text-[17px]" />
            {caption !== (item.caption || "") && (
              <Button onClick={save} disabled={saving} className="h-12 w-full rounded-md">{saving ? "שומר…" : "שמירת הכיתוב"}</Button>
            )}
          </>
        ) : (
          <p>{item.caption || "אין כיתוב"}</p>
        )}
      </div>

      <div className="pt-1">
        <StoryList mediaId={item.id} canAdd={!!canTag} title="סיפורים על התמונה" compact />
      </div>
    </motion.div>
  );
}