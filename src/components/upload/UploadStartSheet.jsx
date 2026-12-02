import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { addFiles } from "@/lib/uploadQueue";
import { VIS_LABEL } from "@/lib/format";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

export default function UploadStartSheet({ open, onOpenChange, album }) {
  const input = useRef(null);
  const [privateOnly, setPrivateOnly] = useState(false);
  const vis = album?.effective_visibility || album?.visibility || "family";

  const onFiles = (e) => {
    if (e.target.files?.length) {
      addFiles(e.target.files, { albumId: album.id, privateOnly });
      onOpenChange(false);
    }
    e.target.value = "";
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-lg sm:max-w-lg sm:mx-auto" dir="rtl">
        <SheetHeader className="text-right">
          <SheetTitle className="font-heading text-[22px]">הוספת תמונות ל"{album?.name}"</SheetTitle>
          <SheetDescription>אפשר לבחור כמה תמונות וסרטונים שרוצים, בלי הגבלה. תמונות שכבר קיימות בארכיון ידולגו.</SheetDescription>
        </SheetHeader>
        <div className="py-4 space-y-4">
          <div className="rounded-md bg-secondary px-4 py-3">
            מי יראה: <span className="font-medium">{privateOnly ? "רק אני" : `כמו האלבום (${VIS_LABEL[vis]})`}</span>
          </div>
          <label className="flex items-center justify-between gap-3 min-h-12">
            <span>סמן את כל התמונות כ"רק אני"</span>
            <Switch checked={privateOnly} onCheckedChange={setPrivateOnly} />
          </label>
          <input ref={input} type="file" multiple accept="image/*,video/*" className="hidden" onChange={onFiles} />
          <Button onClick={() => input.current?.click()} className="w-full h-14 text-[17px] rounded-md [&_svg]:size-6">
            <ImagePlus />
            בחירה מהגלריה
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}