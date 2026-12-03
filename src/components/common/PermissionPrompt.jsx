import { useEffect, useState } from "react";
import { Camera, MapPin } from "lucide-react";
import { answerPermission, onPermissionRequest } from "@/lib/permissionGate";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const COPY = {
  location: {
    icon: MapPin,
    title: "איפה צולמה התמונה?",
    body: "כדי לשמור איפה צולמה התמונה ולהציג אותה על המפה המשפחתית, נבקש מהמכשיר הרשאת מיקום. אפשר גם לבחור מקום ידנית, בלי לתת הרשאה.",
    next: "המשך",
  },
  camera: {
    icon: Camera,
    title: "צילום מתוך הארכיון",
    body: "כדי לצלם תמונה חדשה ולשמור אותה ישר באלבום המשפחתי, נפתח את המצלמה. היא נפתחת רק כשאתם מבקשים לצלם.",
    next: "המשך",
  },
};

/** The one place the explanation appears, before any system permission is requested. */
export default function PermissionPrompt() {
  const [request, setRequest] = useState(null);

  useEffect(() => onPermissionRequest(setRequest), []);

  const copy = request ? COPY[request.kind] : null;
  const Icon = copy?.icon;

  return (
    <Sheet open={!!request} onOpenChange={(next) => { if (!next) answerPermission(false); }}>
      <SheetContent side="bottom" className="max-h-[80vh] rounded-t-lg sm:mx-auto sm:max-w-md" dir="rtl">
        <SheetHeader className="text-right">
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-accent text-primary">
            {Icon ? <Icon className="h-5 w-5" /> : null}
          </span>
          <SheetTitle className="font-heading text-[22px]">{copy?.title}</SheetTitle>
          <SheetDescription className="leading-relaxed">{copy?.body}</SheetDescription>
        </SheetHeader>
        <div className="mt-5 flex flex-col gap-2">
          <Button className="h-12 rounded-md text-[17px]" onClick={() => answerPermission(true)}>
            {copy?.next}
          </Button>
          <Button variant="ghost" className="h-11 text-[15px]" onClick={() => answerPermission(false)}>
            לא עכשיו
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}