import { createContext, useContext, useState } from "react";
import { Lock } from "lucide-react";
import { useFamily } from "@/lib/queries";
import { describeVisibility, normEmails, VIS_TITLE } from "@/lib/visibility";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const Ctx = createContext(() => {});

// One dialog for the whole app: a lock anywhere opens it with that item's setting.
export function VisibilityInfoProvider({ children }) {
  const [info, setInfo] = useState(null);
  const { data: family } = useFamily();
  const setting = info ? { v: info.visibility, emails: normEmails(info.emails) } : null;
  return (
    <Ctx.Provider value={setInfo}>
      {children}
      <Dialog open={!!info} onOpenChange={(open) => !open && setInfo(null)}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="font-heading text-[22px]">{info?.title || "מי רואה את זה?"}</DialogTitle>
            <DialogDescription>אפשר רק לצמצם את מי שרואה, לא להרחיב.</DialogDescription>
          </DialogHeader>
          {setting && (
            <div className="rounded-md border bg-card p-4">
              <p className="font-medium">{VIS_TITLE[setting.v] || VIS_TITLE.family}</p>
              <p className="mt-1 text-muted-foreground">יראו את זה: {describeVisibility(setting, family)}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}

export const useVisibilityInfo = () => useContext(Ctx);

const TONES = {
  plain: "text-muted-foreground hover:text-foreground",
  card: "bg-card/90 text-foreground shadow-float",
  dark: "bg-black/55 text-white hover:bg-black/70",
};

export function VisibilityLock({ visibility, emails, title, className, tone = "plain", label }) {
  const open = useVisibilityInfo();
  if (!visibility || visibility === "family") return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        open({ visibility, emails, title });
      }}
      aria-label="מי רואה את זה"
      className={cn("inline-flex items-center gap-1 rounded-full", TONES[tone] || TONES.plain, className)}
    >
      <Lock className="h-4 w-4" />
      {label && <span className="text-sm font-medium">{label}</span>}
    </button>
  );
}