import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({ meta: [{ title: "מדיניות פרטיות · הארכיון המשפחתי" }] }),
});

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10" dir="rtl">
      <Link to="/" className="text-[15px] text-primary hover:underline">חזרה לארכיון</Link>
      <h1 className="mt-4 flex items-center gap-2 font-heading text-[32px] font-bold">
        <ShieldCheck className="h-7 w-7 text-primary" />
        מדיניות פרטיות
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">עודכן לאחרונה: דצמבר 2026</p>

      <div className="mt-6 space-y-5 text-[16px] leading-relaxed">
        <section>
          <h2 className="font-heading text-[20px] font-bold">מה נשמר</h2>
          <p>
            הארכיון שומר את התמונות והסרטונים שהעליתם, את שמות האלבומים, הכיתובים, התאריכים והמקומות, את הסיפורים וההקלטות,
            ואת פרטי החשבון הבסיסיים: שם, כתובת מייל ותמונת פרופיל.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">מי רואה מה</h2>
          <p>
            כל תמונה, אלבום וסיפור מוגדרים לאחת משלוש רמות: כל המשפחה, אנשים נבחרים, או רק אני. ההרשאה נאכפת בשרת בכל בקשה,
            וכל חיפוש, מפה, ספירה או ייצוא מחזירים רק את מה שמותר לכם לראות.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">קבצים מקוריים</h2>
          <p>
            הקבצים נשמרים באחסון פרטי. אין להם כתובת ציבורית, והם נפתחים רק באמצעות קישור חתום שפג תוקף לאחר שעה.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">עיבוד AI ותמלול</h2>
          <p>
            ניתוח AI מופעל רק לאלבום שמפעילים אותו, וכל הצעה נשמרת בנפרד עד לאישור. תמלול הקלטות מתבצע בשירות זיהוי דיבור.
            אפשר לא להפעיל את התכונות האלה, והארכיון ימשיך לעבוד בלעדיהן.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">וואטסאפ</h2>
          <p>
            אם בוחרים להשתמש בעוזר בוואטסאפ, ההודעות והתמונות שנשלחות אליו נשמרות בארכיון בהתאם להרשאות שלכם. אפשר להתנתק בכל רגע.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">ייצוא ומחיקה</h2>
          <p>
            כל בן משפחה יכול לייצא את הקבצים והמטא-דאטה שלו בכל רגע. תמונות שנמחקות עוברות לסל מחזור ל-30 יום ואז נמחקות סופית.
            לבקשת מחיקת חשבון אפשר לפנות למנהל המשפחה.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">שיתוף עם צד שלישי</h2>
          <p>
            הנתונים אינם נמכרים ואינם משמשים לפרסום. השירותים החיצוניים היחידים הם אחסון קבצים, שליחת מייל, מודלי שפה וזיהוי דיבור,
            ורק לצורך הפעולות שביקשתם.
          </p>
        </section>
      </div>
    </main>
  );
}