import { Loader2, Search, X } from "lucide-react";

export default function SearchBox({ value, onChange, onSubmit, busy }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="relative"
    >
      <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="למשל: סבתא רחל בים, חתונות בשנות ה-80, דלתון 2021"
        aria-label="חיפוש בארכיון"
        className="h-14 w-full rounded-[10px] border border-border/60 bg-card pr-12 pl-12 text-[17px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        enterKeyHint="search"
      />
      <span className="absolute left-3 top-1/2 -translate-y-1/2">
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : value ? (
          <button type="button" onClick={() => onChange("")} aria-label="ניקוי החיפוש" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary">
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        ) : null}
      </span>
    </form>
  );
}