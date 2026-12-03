import { createFileRoute, Link } from "@tanstack/react-router";
import { LifeBuoy } from "lucide-react";

export const Route = createFileRoute("/support")({
  component: SupportPage,
  head: () => ({ meta: [{ title: "תמיכה · הארכיון המשפחתי" }] }),
});

// A public page: support has to be reachable before signing in.
function SupportPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10" dir="rtl">
      <Link to="/" className="text-[15px] text-primary hover:underline">חזרה לארכיון</Link>
      <h1 className="mt-4 flex items-center gap-2 font-heading text-[32px] font-bold">
        <LifeBuoy className="h-7 w-7 text-primary" />
        תמיכה
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">עזרה בשימוש בארכיון המשפחתי</p>

      <div className="mt-6 space-y-6 text-[16px] leading-relaxed">
        <section>
          <h2 className="font-heading text-[20px] font-bold">דברו איתנו</h2>
          <p>
            לכל שאלה, תקלה או בקשה: <span className="font-medium">[כתובת דוא"ל ליצירת קשר]</span>. נשתדל לחזור אליכם
            בהקדם. אם מדובר במחיקת חשבון, כתבו מאיזו כתובת הדוא"ל שאיתה נרשמתם.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">שאלות נפוצות</h2>
          <ul className="mt-2 list-disc space-y-1.5 ps-5">
            <li>לא מצליחים להיכנס? אפשר לאפס סיסמה במסך הכניסה, או להירשם עם הכתובת שהוזמנה.</li>
            <li>תמונה לא מופיעה למישהו במשפחה? בדקו את רמת השיתוף שלה: כל המשפחה, אנשים נבחרים או רק אני.</li>
            <li>תמונה נמחקה בטעות? היא נשארת בסל המחזור ל-30 יום ואפשר לשחזר אותה.</li>
            <li>רוצים גיבוי? במסך ההגדרות אפשר לייצא את הארכיון.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">מסמכים</h2>
          <p>
            <Link to="/privacy" className="text-primary hover:underline">מדיניות פרטיות</Link> ·{" "}
            <Link to="/terms" className="text-primary hover:underline">תנאי שימוש</Link>
          </p>
        </section>
      </div>
    </main>
  );
}