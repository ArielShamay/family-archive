import { useState } from "react";
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Images } from "lucide-react";
import { useArchiveTimeline } from "@/hooks/useArchiveTimeline";
import PhotoTimeline from "@/components/grid/PhotoTimeline";
import { TimelineSkeleton } from "@/components/albums/AlbumPageSkeleton";
import PhotoViewer from "@/components/viewer/PhotoViewer";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";

export default function ArchiveTimeline() {
  const [order, setOrder] = useState("desc");
  const ms = useArchiveTimeline(order);
  const [viewer, setViewer] = useState(null);

  if (ms.isLoading) return <TimelineSkeleton />;
  if (!ms.sections.length) {
    return (
      <EmptyState
        icon={Images}
        title="הציר עוד ריק"
        text="כשיהיו תמונות בארכיון, כולן יופיעו כאן לפי סדר הזמן, חודש אחרי חודש."
      />
    );
  }

  return (
    <div className="pb-8">
      <div className="flex items-center justify-between gap-3 pb-3">
        <p className="text-[15px] text-muted-foreground">{ms.total} פריטים לאורך השנים</p>
        <Button
          variant="outline"
          onClick={() => setOrder((o) => (o === "desc" ? "asc" : "desc"))}
          className="h-11 rounded-md px-3 text-[15px]"
        >
          {order === "desc" ? <ArrowDownWideNarrow className="h-4 w-4" /> : <ArrowUpWideNarrow className="h-4 w-4" />}
          {order === "desc" ? "החדש קודם" : "הישן קודם"}
        </Button>
      </div>
      <PhotoTimeline
        sections={ms.sections}
        ensure={ms.ensure}
        selected={new Map()}
        tileProps={{
          selecting: false,
          onToggle: () => {},
          onLongPress: () => {},
          onOpen: (item, rect) => setViewer({ item, rect }),
        }}
      />
      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={ms.neighbor}
          canEditItem={() => false}
          canSetCover={false}
          onClose={() => setViewer(null)}
          onAction={(type, item, patch) => {
            if (type === "patched") ms.patchLocal(item.id, patch);
          }}
        />
      )}
    </div>
  );
}