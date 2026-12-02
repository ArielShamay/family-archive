import { Plus } from "lucide-react";
import AlbumCard from "@/components/albums/AlbumCard";

export default function SubAlbumRow({ subs, meta, canAdd, onNew }) {
  return (
    <section className="mt-6">
      <h2 className="font-heading font-bold text-[22px] mb-3">תתי-אלבומים</h2>
      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0">
        {subs.map((s) => (
          <AlbumCard key={s.id} album={s} meta={meta?.[s.id]} className="w-40 md:w-52 shrink-0" />
        ))}
        {canAdd && (
          <button
            type="button"
            onClick={onNew}
            className="w-40 md:w-52 shrink-0 aspect-[4/3] rounded-lg border-2 border-dashed border-primary/40 bg-accent/60 text-accent-foreground flex flex-col items-center justify-center gap-1 font-medium"
          >
            <Plus className="h-6 w-6" />
            תת-אלבום חדש
          </button>
        )}
      </div>
    </section>
  );
}