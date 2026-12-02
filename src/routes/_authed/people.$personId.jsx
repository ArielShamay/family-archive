import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronRight, GitBranch, MapPin, Pencil, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { canContribute } from "@/lib/queries";
import { getPersonDetail } from "@/lib/people-fns";
import StoryList from "@/components/stories/StoryList";
import MediaThumb from "@/components/media/MediaThumb";
import PhotoViewer from "@/components/viewer/PhotoViewer";
import PersonFormDialog from "@/components/people/PersonFormDialog";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authed/people/$personId")({
  component: PersonPage,
  head: () => ({ meta: [{ title: "אדם · הארכיון המשפחתי" }] }),
});

const REL_LABEL = { parent: "הורה/ילד", spouse: "בן/בת זוג", sibling: "אח/אחות" };
const years = (p) => {
  const b = p.birth_date ? String(p.birth_date).slice(0, 4) : "";
  const d = p.death_date ? String(p.death_date).slice(0, 4) : "";
  return [b, d].filter(Boolean).join("–");
};

function PersonPage() {
  const { personId } = Route.useParams();
  const { user } = useAuth();
  const canAdd = canContribute(user);
  const { data, isPending, refetch } = useQuery({ queryKey: ["person", personId], queryFn: () => getPersonDetail({ data: { personId } }) });
  const [editing, setEditing] = useState(false);
  const [viewer, setViewer] = useState(null);

  if (isPending) {
    return (
      <div className="space-y-4 py-5">
        <Skeleton className="h-36 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }
  if (!data?.person) {
    return (
      <div className="py-10">
        <EmptyState icon={Users} title="האדם לא נמצא" text="אולי הוא נמחק, או שאין לכם הרשאה לראות אותו." />
      </div>
    );
  }

  const { person, relatives, media, albums, tagCount, canEdit } = data;
  const neighbor = (item, dir) => {
    const i = media.findIndex((m) => m.id === item.id);
    return media[i + (dir === "next" ? 1 : -1)] || null;
  };

  return (
    <div className="py-5 pb-10">
      <Link to="/tree" className="mb-2 inline-flex h-10 items-center gap-1 text-[15px] text-muted-foreground hover:text-foreground">
        <ChevronRight className="h-4 w-4" />
        העץ המשפחתי
      </Link>

      <header className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-4">
        <MediaThumb item={{ id: person.profile_media_id }} className="h-24 w-24 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-[28px] font-bold leading-tight">{person.name}</h1>
          {years(person) && <p className="mt-0.5 flex items-center gap-1.5 text-[15px] text-muted-foreground"><CalendarDays className="h-4 w-4" />{years(person)}</p>}
          {person.birth_place && <p className="mt-0.5 flex items-center gap-1.5 text-[15px] text-muted-foreground"><MapPin className="h-4 w-4" />{person.birth_place}</p>}
          {person.maiden_name && <p className="mt-0.5 text-[15px] text-muted-foreground">שם נעורים: {person.maiden_name}</p>}
          {person.linked_user_email === (user?.email || "").toLowerCase() && (
            <p className="mt-1 inline-block rounded-full bg-accent px-2 py-0.5 text-[13px] text-accent-foreground">זו אתם</p>
          )}
        </div>
        {canEdit && (
          <Button variant="outline" onClick={() => setEditing(true)} className="h-11 rounded-md px-4 text-[15px]">
            <Pencil className="h-4 w-4" />
            עריכה
          </Button>
        )}
      </header>

      {person.bio && <p className="mt-3 whitespace-pre-wrap rounded-lg border bg-card p-4 text-[16px] leading-relaxed">{person.bio}</p>}

      <section className="mt-5">
        <h2 className="mb-2 flex items-center gap-2 font-heading text-[20px] font-bold"><Users className="h-5 w-5 text-primary" />קרובי משפחה</h2>
        {relatives.length ? (
          <div className="flex flex-wrap gap-2">
            {relatives.map((r) => (
              <Link
                key={`${r.id}-${r.type}`}
                to="/people/$personId"
                params={{ personId: r.id }}
                className="inline-flex h-11 items-center gap-2 rounded-full border bg-card px-3 text-[15px] hover:bg-secondary"
              >
                {r.name}
                <span className="text-[12px] text-muted-foreground">{REL_LABEL[r.type]}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-[15px] text-muted-foreground">עוד לא הוגדרו קשרים. אפשר להוסיף בעץ או לייבא GEDCOM.</p>
        )}
      </section>

      {!!albums.length && (
        <section className="mt-5">
          <h2 className="mb-2 font-heading text-[20px] font-bold">מופיע/ה באלבומים</h2>
          <div className="flex flex-wrap gap-2">
            {albums.map((a) => (
              <Link key={a.id} to="/albums/$albumId" params={{ albumId: a.id }} className="inline-flex h-11 items-center rounded-full border bg-card px-3 text-[15px] hover:bg-secondary">
                {a.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <StoryList personId={person.id} narratorId={person.id} canAdd={canAdd} title="סיפורים" />

      <section className="mt-5">
        <h2 className="mb-2 flex items-center gap-2 font-heading text-[20px] font-bold">
          <GitBranch className="h-5 w-5 text-primary" />
          תמונות עם תיוג ({tagCount})
        </h2>
        {media.length ? (
          <div className="grid grid-cols-3 gap-1 md:grid-cols-4 lg:grid-cols-6">
            {media.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={(e) => setViewer({ item: m, rect: e.currentTarget.getBoundingClientRect() })}
                className="relative aspect-square overflow-hidden rounded-sm bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
                aria-label={m.caption || "תמונה"}
              >
                <MediaThumb item={m} className="h-full w-full" />
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-[15px] leading-relaxed text-muted-foreground">
            עוד אין תמונות מתויגות. פותחים תמונה, בוחרים "תייג אנשים" ומסמנים את הפנים.
          </p>
        )}
      </section>

      <PersonFormDialog
        open={editing}
        onOpenChange={setEditing}
        person={person}
        onSaved={() => {
          refetch();
          setEditing(false);
        }}
      />

      {viewer && (
        <PhotoViewer
          start={viewer}
          neighbor={neighbor}
          canEditItem={() => false}
          canSetCover={false}
          onClose={() => setViewer(null)}
          onAction={() => {}}
        />
      )}
    </div>
  );
}