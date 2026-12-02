import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { canContribute } from "@/lib/queries";
import { getMediaTags } from "@/lib/people-fns";
import { getSignedUrl } from "@/lib/signedUrls";
import { downloadOriginal } from "@/lib/mediaActions";
import ZoomableMedia from "@/components/viewer/ZoomableMedia";
import ViewerTopBar from "@/components/viewer/ViewerTopBar";
import ViewerInfoPanel from "@/components/viewer/ViewerInfoPanel";
import TagDialog from "@/components/people/TagDialog";

export default function PhotoViewer({ start, neighbor, album, canEditItem, canSetCover, onClose, onAction }) {
  const { user } = useAuth();
  const taggable = canContribute(user);
  const [item, setItem] = useState(start.item);
  const [pendingDir, setPendingDir] = useState(null);
  const [info, setInfo] = useState(false);
  const [tagging, setTagging] = useState(false);

  const { data: tagData, refetch: refetchTags } = useQuery({
    queryKey: ["tags", item.id],
    queryFn: () => getMediaTags({ data: { mediaIds: [item.id] } }),
  });
  const tags = tagData?.tags?.[item.id] || [];

  const go = useCallback(
    (dir) => {
      const n = neighbor(item, dir);
      if (n === "loading") setPendingDir(dir);
      else if (n) setItem(n);
    },
    [item, neighbor],
  );

  useEffect(() => {
    if (!pendingDir) return;
    const n = neighbor(item, pendingDir);
    if (n !== "loading") {
      if (n) setItem(n);
      setPendingDir(null);
    }
  }, [neighbor, pendingDir, item]);

  // Preload the next and previous photos.
  useEffect(() => {
    for (const d of ["next", "prev"]) {
      const n = neighbor(item, d);
      if (n && n !== "loading" && !n.is_video) getSignedUrl(n.id, "display").then((u) => u && (new Image().src = u));
    }
  }, [item, neighbor]);

  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go("next");
      if (e.key === "ArrowRight") go("prev");
    };
    window.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [go, onClose]);

  async function action(type) {
    if (type === "delete") {
      const next = neighbor(item, "next");
      const prev = neighbor(item, "prev");
      onAction("delete", item);
      const target = [next, prev].find((n) => n && n !== "loading");
      if (target) setItem(target);
      else onClose();
      return;
    }
    if (type === "tag") return setTagging(true);
    onAction(type, item);
  }

  async function download() {
    const url = await getSignedUrl(item.id, "original");
    if (url) downloadOriginal(url, item.original_name);
  }

  const edit = canEditItem(item);
  const nav = "absolute top-1/2 -translate-y-1/2 z-10 h-14 w-14 rounded-full bg-black/40 text-white items-center justify-center hover:bg-black/60";
  return createPortal(
    <div className="fixed inset-0 z-50 bg-black text-white" role="dialog" aria-label="צפייה בתמונה">
      <ZoomableMedia item={item} originRect={start.rect} onSwipe={go} onClose={onClose} onSwipeUp={() => setInfo(true)} />
      <ViewerTopBar item={item} canEditItem={edit} canSetCover={canSetCover} canTag={taggable} onClose={onClose} onInfo={() => setInfo((v) => !v)} onDownload={download} onAction={action} />
      <button type="button" aria-label="התמונה הקודמת" onClick={() => go("prev")} className={`${nav} right-3 ${item.is_video ? "flex" : "hidden md:flex"}`}>
        <ChevronRight className="h-7 w-7" />
      </button>
      <button type="button" aria-label="התמונה הבאה" onClick={() => go("next")} className={`${nav} left-3 ${item.is_video ? "flex" : "hidden md:flex"}`}>
        <ChevronLeft className="h-7 w-7" />
      </button>
      {pendingDir && <Loader2 className="absolute bottom-8 left-1/2 -translate-x-1/2 h-6 w-6 animate-spin" />}
      {info && (
        <ViewerInfoPanel
          item={item}
          album={album}
          canEditItem={edit}
          tags={tags}
          canTag={taggable}
          onTag={() => setTagging(true)}
          onClose={() => setInfo(false)}
          onPatched={(patch) => {
            setItem((p) => ({ ...p, ...patch }));
            onAction("patched", item, patch);
          }}
        />
      )}
      <TagDialog
        open={tagging}
        item={item}
        onClose={() => {
          setTagging(false);
          refetchTags();
        }}
      />
    </div>,
    document.body,
  );
}