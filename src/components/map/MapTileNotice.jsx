import { Loader2 } from "lucide-react";

export default function MapTileNotice({ state, onRetry }) {
  if (!state) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-10 z-[700] flex justify-center" role="status">
      <div className="pointer-events-auto max-w-sm rounded-2xl border bg-card px-4 py-3 text-center text-sm shadow-float">
        {state === "loading" ? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />טוען מפת רקע...</span> : <>
          <p className="font-semibold">{state === "unconfigured" ? "מפת הרקע ממתינה להגדרת מפתח CARTO" : "מפת הרקע לא נטענה כרגע"}</p>
          <p className="mt-1 text-muted-foreground">החיפוש וסיכות המיקום זמינים גם ללא הרקע.</p>
          <button type="button" onClick={onRetry} className="mt-2 min-h-9 rounded-md border px-3 font-medium text-primary hover:bg-accent">טעינת המפה מחדש</button>
        </>}
      </div>
    </div>
  );
}