import { useState } from "react";
import { Loader2, UserX } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { deleteMyAccount } from "@/lib/server-fns";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/** "Delete my account": one destructive row, with a confirmation that names what goes. */
export default function DeleteAccountRow() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteMyAccount({});
      // Clears the session and lands on the sign-in page.
      base44.auth.logout(`${window.location.origin}/login`);
    } catch {
      setBusy(false);
      setError("מחיקת החשבון לא הצליחה. נסו שוב.");
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setOpen(next);
        setError(null);
      }}
    >
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className="flex min-h-16 w-full items-center gap-3 px-4 text-right text-destructive transition-colors duration-150 hover:bg-secondary"
        >
          <UserX className="h-5 w-5" />
          <span className="flex-1 font-medium">מחיקת החשבון שלי</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>למחוק את החשבון?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-[15px] leading-relaxed">
              <p>הפעולה סופית ואי אפשר לבטל אותה. יימחקו:</p>
              <ul className="list-disc space-y-1 ps-5">
                <li>כל התמונות שהעליתם, גם אלו שבאלבומים של בני משפחה</li>
                <li>האלבומים, הסיפורים וההקלטות שיצרתם</li>
                <li>הפרופיל, ההגדרות והשיוך שלכם בעץ המשפחתי</li>
              </ul>
              <p>תמונות וסיפורים של בני משפחה אחרים יישארו בארכיון.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="text-[14px] text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>ביטול</AlertDialogCancel>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-destructive px-5 text-[15px] font-semibold text-destructive-foreground disabled:opacity-50 sm:mt-0"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "מוחק…" : "מחיקת החשבון"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}