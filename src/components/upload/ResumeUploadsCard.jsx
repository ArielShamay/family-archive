import { useRef } from "react";
import { RotateCcw } from "lucide-react";
import { addFiles, clearPending } from "@/lib/uploadQueue";
import { Button } from "@/components/ui/button";

// Browsers can't keep picked files across a reload, so we ask to pick them again.
// Anything that already uploaded is recognized and skipped automatically.
export default function ResumeUploadsCard({ pending, onDone }) {
  const input = useRef(null);
  const close = () => {
    clearPending();
    onDone();
  };
  return (
    <div className="fixed z-40 bottom-[calc(var(--tabs-h)+12px)] lg:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 sm:w-[380px] rounded-lg border bg-card shadow-float p-4">
      <p className="font-medium">ההעלאה הקודמת לא הסתיימה</p>
      <p className="text-sm text-muted-foreground mt-1">
        {pending.files.length} קבצים לא עלו. בחרו אותם שוב מהגלריה, ומה שכבר עלה ידולג אוטומטית.
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            addFiles(e.target.files, { albumId: pending.albumId, privateOnly: pending.privateOnly });
            onDone();
          }
        }}
      />
      <div className="flex gap-2 mt-3">
        <Button className="h-12 flex-1 rounded-md" onClick={() => input.current?.click()}>
          <RotateCcw className="h-5 w-5" />
          המשך העלאה
        </Button>
        <Button variant="outline" className="h-12 rounded-md" onClick={close}>לא, תודה</Button>
      </div>
    </div>
  );
}