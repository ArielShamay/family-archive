import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({ meta: [{ title: "מדיניות פרטיות · הארכיון המשפחתי" }] }),
});

// A public page: it opens without signing in, so the stores can review it.
function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10" dir="rtl">
      <Link to="/" className="text-[15px] text-primary hover:underline">חזרה לארכיון</Link>
      <h1 className="mt-4 flex items-center gap-2 font-heading text-[32px] font-bold">
        <ShieldCheck className="h-7 w-7 text-primary" />
        מדיניות פרטיות
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">עודכן לאחרונה: דצמבר 2026</p>

      <div className="mt-6 space-y-6 text-[16px] leading-relaxed">
        <section>
          <h2 className="font-heading text-[20px] font-bold">מה נאסף</h2>
          <p>
            פרטי החשבון: שם, כתובת דוא"ל, תמונת פרופיל וסיסמה מוצפנת (או חשבון Google שמקושר אליכם).
            התוכן שאתם מעלים: תמונות וסרטונים, שמות אלבומים, כיתובים, תאריכים ומקומות, הקלטות קוליות והתמלולים שלהן,
            והאנשים והקשרים בעץ המשפחתי.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">מיקום ומצלמה</h2>
          <p>
            מיקום של תמונה נשמר רק אם אישרתם הרשאת מיקום, או אם בחרתם מקום ידנית; הוא מגיע מנתוני ה-EXIF של התמונה
            או מקריאת מיקום חד-פעמית. המצלמה נפתחת רק כשלוחצים "צלם עכשיו". אפשר להשתמש בארכיון בלי לתת אף אחת
            מההרשאות האלה, ולבחור מקום מתוך רשימת מקומות במקום.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">מי רואה מה</h2>
          <p>
            כל תמונה, אלבום וסיפור מוגדרים לאחת משלוש רמות: כל המשפחה, אנשים נבחרים, או רק אני. ההרשאה נאכפת בשרת
            בכל בקשה, וכל חיפוש, מפה, ספירה או ייצוא מחזירים רק את מה שמותר לכם לראות.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">קבצים מקוריים</h2>
          <p>
            הקבצים נשמרים באחסון פרטי. אין להם כתובת ציבורית, והם נפתחים רק באמצעות קישור חתום שפג תוקף לאחר שעה.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">שירותי צד שלישי</h2>
          <p>אלה השירותים החיצוניים שהאפליקציה נעזרת בהם, ומה נשלח אליהם:</p>
          <ul className="mt-2 list-disc space-y-1.5 ps-5">
            <li><span className="font-medium">Base44</span> — אחסון האפליקציה, הנתונים והקבצים, התחברות ושליחת דוא"ל.</li>
            <li><span className="font-medium">OpenFreeMap ו-OpenStreetMap</span> — אריחי המפה. נשלחות אליהם בקשות לתצוגת המפה, כולל אזור התצוגה.</li>
            <li><span className="font-medium">Photon של komoot</span> — חיפוש מקומות ושמות מקומות. נשלחים אליו טקסט החיפוש וקואורדינטות של אזור התצוגה.</li>
            <li><span className="font-medium">Google</span> — התחברות עם חשבון Google, אם בוחרים בה.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">עיבוד AI ותמלול</h2>
          <p>
            ניתוח AI מופעל רק לאלבום שמפעילים אותו, וכל הצעה נשמרת בנפרד עד לאישור. תמלול הקלטות מתבצע בשירות זיהוי דיבור.
            אפשר לא להפעיל את התכונות האלה, והארכיון ימשיך לעבוד בלעדיהן.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">אין מעקב פרסומי</h2>
          <p>
            אין באפליקציה פרסומות, פיקסלים או מעקב אחרי התנהגות לצורכי שיווק, והנתונים אינם נמכרים לאף אחד.
            אין דיווח עליכם לרשתות פרסום.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">ייצוא ומחיקת חשבון</h2>
          <p>
            כל בן משפחה יכול לייצא את הקבצים והמטא-דאטה שלו בכל רגע. תמונות שנמחקות עוברות לסל מחזור ל-30 יום ואז נמחקות סופית.
            מחיקת חשבון נמצאת במסך ההגדרות: היא מוחקת את החשבון ואת התמונות, האלבומים והסיפורים שלכם, ואינה ניתנת לביטול.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-[20px] font-bold">יצירת קשר</h2>
          <p>
            שאלות על הפרטיות או בקשה בנוגע לנתונים שלכם:{" "}
            <span className="font-medium">[כתובת דוא"ל ליצירת קשר]</span>. אפשר גם לקרוא את{" "}
            <Link to="/terms" className="text-primary hover:underline">תנאי השימוש</Link> ואת{" "}
            <Link to="/support" className="text-primary hover:underline">עמוד התמיכה</Link>.
          </p>
        </section>
      </div>
    </main>
  );
}