import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { canContribute, canEdit, useAlbum, useAlbumMeta, useSubAlbums } from "@/lib/queries";
import { settingOf } from "@/lib/visibility";
import { useMonthSections } from "@/hooks/useMonthSections";
import { addToAlbum, moveToAlbum, setPrivacy, softDelete } from "@/lib/mediaActions";
import Breadcrumbs from "@/components/albums/Breadcrumbs";
import AlbumHeader from "@/components/albums/AlbumHeader";
import SubAlbumRow from "@/components/albums/SubAlbumRow";
import AlbumToolbar from "@/components/albums/AlbumToolbar";
import AlbumPageSkeleton, { TimelineSkeleton } from "@/components/albums/AlbumPageSkeleton";
import AlbumFormSheet from "@/components/albums/AlbumFormSheet";
import AlbumSharingSheet from "@/components/sharing/AlbumSharingSheet";
import CoverPickerDialog, { setAlbumCover } from "@/components/albums/CoverPickerDialog";
import DeleteAlbumDialog from "@/components/albums/DeleteAlbumDialog";
import PhotoTimeline from "@/components/grid/PhotoTimeline";
import SelectionBar from "@/components/grid/SelectionBar";
import AlbumPickerDialog from "@/components/media/AlbumPickerDialog";
import MediaPrivacyDialog from "@/components/media/MediaPrivacyDialog";
import PhotoViewer from "@/components/viewer/PhotoViewer";
import UploadStartSheet from "@/components/upload/UploadStartSheet";
import EmptyState from "@/components/common/EmptyState";
import LocationSuggestion from "@/components/albums/LocationSuggestion";
import AiAlbumSheet from "@/components/ai/AiAlbumSheet";
import StoryList from "@/components/stories/StoryList";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/albums/$albumId")({
  component: AlbumPage,
  head: () => ({ meta: [{ title: "אלבום · הארכיון המשפחתי" }] }),
});

function AlbumPage() {
  const { albumId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: album, isPending } = useAlbum(albumId);
  const { data: parent } = useAlbum(album?.parent_album_id);
  const { data: subs = [] } = useSubAlbums(albumId);
  const meta = useAlbumMeta(album ? [album.id, ...subs.map((s) => s.id)] : []);
  const [includeSubs, setIncludeSubs] = useState(true);
  const [order, setOrder] = useState("asc");
  const [dialog, setDialog] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [selected, setSelected] = useState(new Map());

  const isTop = !!album && !album.parent_album_id;
  const subIds = subs.map((s) => s.id).join(",");
  const ids = useMemo(
    () => (album ? [album.id, ...(isTop && includeSubs && subIds ? subIds.split(",") : [])] : []),
    [album?.id, isTop, includeSubs, subIds], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const ms = useMonthSections(ids, order);

  useEffect(() => {
    setSelected(new Map());
    setViewer(null);
    setDialog(null);
  }, [albumId]);

  if (isPending) return <AlbumPageSkeleton />;

  const canAdd = canContribute(user);
  const canManage = canEdit(user, album);
  const close = () => setDialog(null);
  const afterChange = () => {
    ms.refresh();
    qc.invalidateQueries({ queryKey: ["albums"] });
  };
  const editable = (items) => {
    const ok = items.filter((m) => canEdit(user, m));
    if (ok.length < items.length) toast(`${items.length - ok.length} תמונות שהעלו אחרים לא שונו`);
    return ok;
  };
  const toggle = (item) =>
    setSelected((prev) => {
      const n = new Map(prev);
      n.has(item.id) ? n.delete(item.id) : n.set(item.id, item);
      return n;
    });

  async function mediaAction(type, items) {
    if (type === "delete") {
      const list = editable(items);
      if (!list.length) return;
      // The photos leave the grid immediately; a refused delete reloads the real list.
      ms.removeLocal(list.map((m) => m.id));
      setSelected(new Map());
      try {
        await softDelete(list, { onUndone: afterChange });
      } catch {
        toast.error("המחיקה נכשלה, התמונות חזרו");
      } finally {
        afterChange();
      }
    } else setDialog({ type, items });
  }

  function headerAction(type) {
    if (type === "duplicates") return navigate({ to: "/duplicates", search: { album: album.id } });
    if (type === "delete" && (album.photo_count > 0 || subs.length)) {
      return toast.error("אפשר למחוק רק אלבום ריק. העבירו או מחקו קודם את התמונות ותתי-האלבומים.");
    }
    setDialog({ type });
  }

  async function viewerAction(type, item, patch) {
    if (type === "patched") return ms.patchLocal(item.id, patch);
    if (type === "cover") {
      await setAlbumCover(album, item);
      qc.invalidateQueries({ queryKey: ["albums"] });
      return toast("תמונת האלבום עודכנה");
    }
    mediaAction(type, [item]);
  }

  async function pickAlbum(target) {
    const { type, items } = dialog;
    const list = editable(items);
    close();
    if (!list.length) return;
    if (type === "move") await moveToAlbum(list, target.id);
    else await addToAlbum(list, target.id);
    toast(`${list.length} תמונות ${type === "move" ? "הועברו" : "נוספו"} ל"${target.name}"`);
    setSelected(new Map());
    afterChange();
  }

  async function savePrivacy(v) {
    const list = editable(dialog.items);
    if (!list.length) return;
    await setPrivacy(list, v);
    toast("הגדרות הפרטיות נשמרו");
    setSelected(new Map());
    afterChange();
  }

  return (
    <div className="pb-8">
      <Breadcrumbs album={album} parent={parent} />
      <AlbumHeader
        album={album}
        parent={parent}
        canAdd={canAdd}
        canManage={canManage}
        count={meta?.[album.id]?.count}
        coverId={meta?.[album.id]?.cover_photo_id}
        coverThumbhash={meta?.[album.id]?.cover_thumbhash}
        onAction={headerAction}
        onPlace={() =>
          navigate({
            to: "/map",
            search: { album: album.location_inherited && album.parent_album_id ? album.parent_album_id : album.id },
          })
        }
      />
      <LocationSuggestion album={album} canManage={canManage} />
      {album && album.lat == null && !album.photo_count && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4" />
          הוסף מיקום כדי לראות את האלבום על המפה
          {canManage && (
            <Button variant="ghost" className="h-9 rounded-md text-sm" onClick={() => setDialog({ type: "edit" })}>
              הוספת מיקום
            </Button>
          )}
        </div>
      )}
      {isTop && (subs.length > 0 || canAdd) && (
        <SubAlbumRow subs={subs} meta={meta} canAdd={canAdd} onNew={() => setDialog({ type: "sub" })} />
      )}
      <StoryList albumId={album.id} canAdd={canAdd} title="סיפורים באלבום" />
      <AlbumToolbar
        showSubToggle={isTop && subs.length > 0}
        includeSubs={includeSubs}
        onIncludeSubs={setIncludeSubs}
        order={order}
        onOrder={setOrder}
        total={ms.total}
      />
      {ms.isLoading ? (
        <TimelineSkeleton />
      ) : ms.sections.length === 0 ? (
        <EmptyState
          icon={ImagePlus}
          title="עוד אין כאן תמונות"
          text="מוסיפים תמונות וסרטונים ישר מהגלריה של הטלפון או מהמחשב."
          actionLabel={canAdd ? "הוספת תמונות" : undefined}
          actionIcon={ImagePlus}
          onAction={() => setDialog({ type: "upload" })}
        />
      ) : (
        <PhotoTimeline
          sections={ms.sections}
          ensure={ms.ensure}
          selected={selected}
          tileProps={{
            selecting: selected.size > 0,
            onToggle: toggle,
            onLongPress: toggle,
            onOpen: (item, rect) => setViewer({ item, rect }),
          }}
        />
      )}

      {canAdd && selected.size === 0 && (
        <button
          type="button"
          onClick={() => setDialog({ type: "upload" })}
          className="lg:hidden fixed z-30 bottom-[calc(var(--tabs-h)+12px)] left-4 h-14 px-5 rounded-full bg-primary text-primary-foreground shadow-float flex items-center gap-2 font-medium text-[17px]"
        >
          <ImagePlus className="h-6 w-6" />הוספת תמונות
        </button>
      )}
      {selected.size > 0 && (
        <SelectionBar count={selected.size} onClear={() => setSelected(new Map())} onAction={(t) => mediaAction(t, [...selected.values()])} />
      )}

      <UploadStartSheet open={dialog?.type === "upload"} onOpenChange={close} album={album} />
      <AlbumFormSheet open={dialog?.type === "edit"} onOpenChange={close} album={album} parent={parent} />
      <AlbumFormSheet open={dialog?.type === "sub"} onOpenChange={close} parent={album} />
      <AlbumSharingSheet
        open={dialog?.type === "share"}
        onOpenChange={close}
        album={album}
        onDelete={() => setDialog({ type: "delete" })}
      />
      <AiAlbumSheet open={dialog?.type === "ai"} onOpenChange={close} album={album} onRan={afterChange} />
      <CoverPickerDialog open={dialog?.type === "cover"} onOpenChange={close} album={album} albumIds={ids} />
      <DeleteAlbumDialog open={dialog?.type === "delete"} onOpenChange={close} album={album} />
      <AlbumPickerDialog
        open={dialog?.type === "move" || dialog?.type === "add"}
        onOpenChange={close}
        title={dialog?.type === "move" ? "העברה לאלבום" : "הוספה לאלבום נוסף"}
        description={dialog?.type === "add" ? "התמונה תופיע בשני האלבומים, בלי לשכפל את הקובץ" : undefined}
        excludeId={dialog?.type === "move" ? album.id : undefined}
        onPick={pickAlbum}
      />
      <MediaPrivacyDialog
        open={dialog?.type === "privacy"}
        onOpenChange={close}
        items={dialog?.items}
        onSave={savePrivacy}
        albumSetting={
          album
            ? album.effective_visibility
              ? { v: album.effective_visibility, emails: album.effective_viewers || [] }
              : settingOf(album)
            : { v: "family", emails: [] }
        }
        onChangeAlbum={() => setDialog({ type: "share" })}
      />
      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={ms.neighbor}
          album={album}
          canEditItem={(m) => canEdit(user, m)}
          canSetCover={canManage}
          onClose={() => setViewer(null)}
          onAction={viewerAction}
        />
      )}
    </div>
  );
}