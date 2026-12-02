import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Mic, Plus } from "lucide-react";
import { listStories } from "@/lib/story-fns";
import StoryCard from "@/components/stories/StoryCard";
import StoryComposer from "@/components/stories/StoryComposer";
import { Button } from "@/components/ui/button";

export default function StoryList({ mediaId, personId, albumId, narratorId, title = "סיפורים", canAdd = true, compact = false }) {
  const key = [mediaId || "", personId || "", albumId || ""].join("|");
  const { data, refetch, isPending } = useQuery({
    queryKey: ["stories", key],
    queryFn: () => listStories({ data: { mediaId, personId, albumId, limit: compact ? 3 : 30 } }),
  });
  const [composing, setComposing] = useState(false);
  const stories = data?.stories || [];

  if (!isPending && !stories.length && !canAdd) return null;

  return (
    <section className={compact ? "" : "mt-6"}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
          <BookOpen className="h-5 w-5 text-primary" />
          {title}
          {stories.length > 0 && <span className="text-sm font-normal text-muted-foreground">{stories.length}</span>}
        </h2>
        {canAdd && (
          <Button onClick={() => setComposing(true)} className="h-12 rounded-md px-4 text-[16px]">
            <Mic className="h-5 w-5" />
            {mediaId ? "ספר על התמונה" : "הוסף סיפור"}
          </Button>
        )}
      </div>

      {isPending ? (
        <div className="h-20 animate-pulse rounded-lg bg-secondary" />
      ) : stories.length ? (
        <div className="space-y-3">
          {stories.map((s) => <StoryCard key={s.id} story={s} onChanged={refetch} />)}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-[15px] leading-relaxed text-muted-foreground">
          עוד אין סיפורים כאן. הקליטו או כתבו זיכרון קצר, והוא יופיע מתחת לתמונות.
        </p>
      )}

      {canAdd && (
        <StoryComposer
          open={composing}
          onOpenChange={setComposing}
          mediaIds={mediaId ? [mediaId] : []}
          personIds={personId ? [personId] : []}
          albumId={albumId}
          narratorId={narratorId}
          onSaved={refetch}
        />
      )}
    </section>
  );
}