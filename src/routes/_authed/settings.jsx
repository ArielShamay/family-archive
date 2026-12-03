import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Copy, GitBranch, LogOut, ShieldCheck, Sparkles, Trash2, Users } from "lucide-react";
import ExportCard from "@/components/settings/ExportCard";
import WeeklyQuestionCard from "@/components/settings/WeeklyQuestionCard";
import DigestOptIn from "@/components/settings/DigestOptIn";
import WhatsAppButton from "@/components/common/WhatsAppButton";
import { useAuth } from "@/lib/AuthContext";
import ProfileCard from "@/components/settings/ProfileCard";
import MyPersonCard from "@/components/settings/MyPersonCard";
import AiCapCard from "@/components/settings/AiCapCard";
import CirclesSection from "@/components/sharing/CirclesSection";
import ThemeCard from "@/components/settings/ThemeCard";
import DeleteAccountRow from "@/components/settings/DeleteAccountRow";

export const Route = createFileRoute("/_authed/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "הגדרות · הארכיון המשפחתי" }] }),
});

function SettingsPage() {
  const { user, logout } = useAuth();
  const row = "flex items-center gap-3 min-h-16 px-4 hover:bg-secondary transition-colors duration-150";
  return (
    <div className="py-5 max-w-2xl space-y-5">
      <h1 className="font-heading font-bold text-[32px]">הגדרות</h1>
      <ProfileCard />
      <ThemeCard />
      <DigestOptIn />
      <MyPersonCard />
      <CirclesSection />
      <nav className="rounded-lg border bg-card divide-y overflow-hidden">
        <Link to="/tree" className={row}>
          <GitBranch className="h-5 w-5 text-primary" />
          <span className="flex-1"><span className="block font-medium">העץ המשפחתי</span><span className="block text-sm text-muted-foreground">אנשים, קשרים וייבוא GEDCOM</span></span>
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </Link>
        <Link to="/review" className={row}>
          <Sparkles className="h-5 w-5 text-primary" />
          <span className="flex-1"><span className="block font-medium">תור אישורים</span><span className="block text-sm text-muted-foreground">הצעות AI שמחכות לאישור</span></span>
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </Link>
        <Link to="/assistant" className={row}>
          <Sparkles className="h-5 w-5 text-primary" />
          <span className="flex-1"><span className="block font-medium">עוזר הארכיון</span><span className="block text-sm text-muted-foreground">לשאול שאלות ולסדר תמונות, גם בוואטסאפ</span></span>
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </Link>
        {user?.role === "admin" && (
          <Link to="/family" className={row}>
            <Users className="h-5 w-5 text-primary" />
            <span className="flex-1"><span className="block font-medium">ניהול משפחה</span><span className="block text-sm text-muted-foreground">הזמנת בני משפחה והרשאות</span></span>
            <ChevronLeft className="h-5 w-5 text-muted-foreground" />
          </Link>
        )}
        {user?.role === "admin" && (
          <Link to="/duplicates" search={{ all: "1" }} className={row}>
            <Copy className="h-5 w-5 text-primary" />
            <span className="flex-1"><span className="block font-medium">סריקת כל הארכיון</span><span className="block text-sm text-muted-foreground">חיפוש כפילויות בכל התמונות</span></span>
            <ChevronLeft className="h-5 w-5 text-muted-foreground" />
          </Link>
        )}
        <Link to="/trash" className={row}>
          <Trash2 className="h-5 w-5 text-primary" />
          <span className="flex-1"><span className="block font-medium">סל מחזור</span><span className="block text-sm text-muted-foreground">תמונות שנמחקו ב-30 הימים האחרונים</span></span>
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </Link>
        <button type="button" onClick={logout} className={`${row} w-full text-right text-destructive`}>
          <LogOut className="h-5 w-5" />
          <span className="flex-1 font-medium">התנתקות</span>
        </button>
        <DeleteAccountRow />
      </nav>
      {user?.role === "admin" && <WeeklyQuestionCard />}
      <AiCapCard />
      <ExportCard />
      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-heading text-[20px] font-bold">שלחו תמונות בוואטסאפ</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
          אפשר לשלוח תמונות והודעות קוליות לעוזר הארכיון בוואטסאפ, והוא ישמור אותן באלבום שתבחרו. כדי שהעוזר ידע מי אתם, צריך להיות מחוברים לאפליקציה.
        </p>
        <div className="mt-3">
          <WhatsAppButton />
        </div>
      </section>
      <section className="rounded-lg border bg-card p-4">
        <h2 className="flex items-center gap-2 font-heading text-[20px] font-bold">
          <ShieldCheck className="h-5 w-5 text-primary" />
          פרטיות
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          מנהלי האפליקציה ב-Base44 יכולים לראות את כל הנתונים בלוח הניהול. "רק אני" מסתיר מבני המשפחה בתוך האפליקציה.
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-[15px]">
          <Link to="/privacy" className="text-primary hover:underline">מדיניות פרטיות</Link>
          <Link to="/terms" className="text-primary hover:underline">תנאי שימוש</Link>
          <Link to="/support" className="text-primary hover:underline">תמיכה</Link>
        </div>
      </section>
    </div>
  );
}