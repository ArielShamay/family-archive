import { useQuery } from "@tanstack/react-query";
import { useAllAlbums, useFamily } from "@/lib/queries";
import { listPeople } from "@/lib/people-fns";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "__all";

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

const select = "h-11 rounded-md text-[15px] min-w-36";

export default function SearchFilters({ filters, onChange }) {
  const { data: albums = [] } = useAllAlbums();
  const { data: family = [] } = useFamily();
  const { data: people = [] } = useQuery({ queryKey: ["people", "list"], queryFn: () => listPeople(), staleTime: 5 * 60 * 1000 });

  const set = (patch) => onChange({ ...filters, ...patch });
  const pick = (v) => (v === ALL ? undefined : v);

  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-3">
      <Field label="משנה">
        <Input
          type="number"
          inputMode="numeric"
          placeholder="1970"
          value={filters.from ?? ""}
          onChange={(e) => set({ from: e.target.value ? Number(e.target.value) : undefined })}
          className="h-11 w-24 rounded-md text-[15px]"
        />
      </Field>
      <Field label="עד שנה">
        <Input
          type="number"
          inputMode="numeric"
          placeholder="1999"
          value={filters.to ?? ""}
          onChange={(e) => set({ to: e.target.value ? Number(e.target.value) : undefined })}
          className="h-11 w-24 rounded-md text-[15px]"
        />
      </Field>
      <Field label="מקום">
        <Input
          placeholder="דלתון"
          value={filters.place ?? ""}
          onChange={(e) => set({ place: e.target.value || undefined })}
          className="h-11 w-32 rounded-md text-[15px]"
        />
      </Field>
      <Field label="אדם">
        <Select value={filters.personId || ALL} onValueChange={(v) => set({ personId: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי אדם"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל האנשים</SelectItem>
            {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field label="אלבום">
        <Select value={filters.albumId || ALL} onValueChange={(v) => set({ albumId: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי אלבום"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל האלבומים</SelectItem>
            {albums.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field label="הועלה על ידי">
        <Select value={filters.uploader || ALL} onValueChange={(v) => set({ uploader: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי מעלה"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל המשפחה</SelectItem>
            {family.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field label="סוג">
        <Select value={filters.type || ALL} onValueChange={(v) => set({ type: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי סוג"><SelectValue placeholder="הכל" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>תמונות וסרטונים</SelectItem>
            <SelectItem value="photo">תמונות בלבד</SelectItem>
            <SelectItem value="video">סרטונים בלבד</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}