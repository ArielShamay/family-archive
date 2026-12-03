import { useQuery } from "@tanstack/react-query";
import { useAllAlbums, useFamily } from "@/lib/queries";
import { listPeople } from "@/lib/people-fns";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "__all";

// An iOS inset group: one material card, a label on the right, its control on the left.
function Row({ label, children }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border/40 last:border-b-0">
      <span className="shrink-0 text-[15px] font-medium">{label}</span>
      <div className="flex min-w-0 justify-end">{children}</div>
    </div>
  );
}

const field = "h-9 rounded-lg border-0 bg-secondary px-2 text-[15px]";
const select = "h-9 min-w-[128px] rounded-lg border-0 bg-secondary text-[15px]";

export default function SearchFilters({ filters, onChange }) {
  const { data: albums = [] } = useAllAlbums();
  const { data: family = [] } = useFamily();
  const { data: people = [] } = useQuery({ queryKey: ["people", "list"], queryFn: () => listPeople(), staleTime: 5 * 60 * 1000 });

  const set = (patch) => onChange({ ...filters, ...patch });
  const pick = (v) => (v === ALL ? undefined : v);

  return (
    <div className="material mt-3 rounded-2xl px-4">
      <Row label="משנה">
        <Input
          type="number"
          inputMode="numeric"
          aria-label="משנה"
          placeholder="1970"
          value={filters.from ?? ""}
          onChange={(e) => set({ from: e.target.value ? Number(e.target.value) : undefined })}
          className={`${field} w-24 text-end`}
        />
      </Row>
      <Row label="עד שנה">
        <Input
          type="number"
          inputMode="numeric"
          aria-label="עד שנה"
          placeholder="1999"
          value={filters.to ?? ""}
          onChange={(e) => set({ to: e.target.value ? Number(e.target.value) : undefined })}
          className={`${field} w-24 text-end`}
        />
      </Row>
      <Row label="מקום">
        <Input
          aria-label="מקום"
          placeholder="דלתון"
          value={filters.place ?? ""}
          onChange={(e) => set({ place: e.target.value || undefined })}
          className={`${field} w-32`}
        />
      </Row>
      <Row label="אדם">
        <Select value={filters.personId || ALL} onValueChange={(v) => set({ personId: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי אדם"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל האנשים</SelectItem>
            {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Row>
      <Row label="אלבום">
        <Select value={filters.albumId || ALL} onValueChange={(v) => set({ albumId: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי אלבום"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל האלבומים</SelectItem>
            {albums.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Row>
      <Row label="הועלה על ידי">
        <Select value={filters.uploader || ALL} onValueChange={(v) => set({ uploader: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי מעלה"><SelectValue placeholder="כולם" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>כל המשפחה</SelectItem>
            {family.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </Row>
      <Row label="סוג">
        <Select value={filters.type || ALL} onValueChange={(v) => set({ type: pick(v) })} dir="rtl">
          <SelectTrigger className={select} aria-label="סינון לפי סוג"><SelectValue placeholder="הכל" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>תמונות וסרטונים</SelectItem>
            <SelectItem value="photo">תמונות בלבד</SelectItem>
            <SelectItem value="video">סרטונים בלבד</SelectItem>
          </SelectContent>
        </Select>
      </Row>
    </div>
  );
}