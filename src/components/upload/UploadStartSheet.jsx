import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, MapPin } from "lucide-react";
import { addFiles } from "@/lib/uploadQueue";
import { getPosition, hasGeolocation } from "@/lib/geolocation";
import { requestPermission } from "@/lib/permissionGate";
import { reversePlaceClient } from "@/lib/photon";
import { VIS_LABEL } from "@/lib/format";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

const LOCATION_ERROR = {
  0: "הדפדפן הזה לא מאפשר איתור מיקום.",
  1: "אין הרשאת מיקום. באייפון: הגדרות ← פרטיות ← שירותי מיקום ← Safari. באנדרואיד: הרשאות האתר ב-Chrome.",
  2: "לא הצלחנו לאתר את המיקום.",
  3: "לא הצלחנו לאתר את המיקום.",
};

export default function UploadStartSheet({ open, onOpenChange, album }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const [privateOnly, setPrivateOnly] = useState(false);
  const [geo, setGeo] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(null);
  const vis = album?.effective_visibility || album?.visibility || "family";

  const onFiles = (e) => {
    if (e.target.files?.length) {
      addFiles(e.target.files, { albumId: album.id, privateOnly, geo });
      onOpenChange(false);
    }
    e.target.value = "";
  };

  // "מהמיקום שלי": one fix, from this click only.
  const locate = async () => {
    setLocError(null);
    if (!(await requestPermission("location"))) return;
    setLocating(true);
    try {
      const position = await getPosition();
      const place = await reversePlaceClient(position.lat, position.lng).catch(() => null);
      setGeo({ ...position, placeName: place?.label || place?.name || null });
    } catch (error) {
      setLocError(error?.code ?? 3);
    } finally {
      setLocating(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-lg sm:mx-auto sm:max-w-lg" dir="rtl">
        <SheetHeader className="text-right">
          <SheetTitle className="font-heading text-[22px]">הוספת תמונות ל"{album?.name}"</SheetTitle>
          <SheetDescription>אפשר לבחור כמה תמונות וסרטונים שרוצים, בלי הגבלה. תמונות שכבר קיימות בארכיון ידולגו.</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div className="rounded-md bg-secondary px-4 py-3">
            מי יראה: <span className="font-medium">{privateOnly ? "רק אני" : `כמו האלבום (${VIS_LABEL[vis]})`}</span>
          </div>
          <label className="flex min-h-12 items-center justify-between gap-3">
            <span>סמן את כל התמונות כ"רק אני"</span>
            <Switch checked={privateOnly} onCheckedChange={setPrivateOnly} />
          </label>

          {hasGeolocation() && (
            <div className="space-y-1.5">
              <Button variant="secondary" onClick={locate} disabled={locating} className="h-12 w-full rounded-md text-[16px] [&_svg]:size-5">
                {locating ? <Loader2 className="animate-spin" /> : <MapPin />}
                {locating ? "מאתר מיקום…" : geo ? "עדכן את המיקום שלי" : "מהמיקום שלי"}
              </Button>
              {geo && (
                <p className="text-[13px] text-muted-foreground">
                  מיקום נרשם · דיוק ±{Math.round(geo.accuracy)} מ'
                  {geo.placeName ? ` · ${geo.placeName}` : ""}
                </p>
              )}
              {locError != null && (
                <p className="text-[13px] leading-snug text-destructive">{LOCATION_ERROR[locError] || LOCATION_ERROR[3]}</p>
              )}
            </div>
          )}

          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFiles} />
          <input ref={gallery} type="file" multiple accept="image/*,video/*" className="hidden" onChange={onFiles} />
          <div className="flex flex-col gap-2">
            <Button onClick={async () => { if (await requestPermission("camera")) camera.current?.click(); }} className="h-14 rounded-md text-[17px] [&_svg]:size-6">
              <Camera />
              צלם עכשיו
            </Button>
            <Button variant="secondary" onClick={() => gallery.current?.click()} className="h-14 rounded-md text-[17px] [&_svg]:size-6">
              <ImagePlus />
              בחירה מהגלריה
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}