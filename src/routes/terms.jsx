import { createFileRoute, Link } from "@tanstack/react-router";
import { ScrollText } from "lucide-react";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
  head: () => ({ meta: [{ title: "תנאי שימוש · הארכיון המשפחתי" }] }),
});

// A public page: it opens without signing in, so the stores can review it.
function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10" dir="rtl">
      <Link to="/" className="text-[15px] text-primary hover:underline">חזרה לארכיון</Link>
      <h1 className="mt-4 flex items-center gap-2 font-heading text-[32px] font-bold">
        <ScrollText className="h-7 w-7 text-primary" />
        תנאי שימוש
      </h1>
      <p className="mt-2 text-[15px] text-muted-foreground">עודכן לאחרונה: דצמבר 2026</p>

      <div className="mt-6 space-y-6 text-[16px] leading-relaxed">
        <section>
          <h2 className="font-heading text-[20px] font-bold">מהו הארכיון</h2>
          <p>
            הארכיון המשפחתי הוא שירות פרטי לשימור תמונות, סרטונים וסיפורים של משפחה אחת. השימוש מיועד לבני המשפחה
            שהוזמנו בלבד, ואין בו תוכן ציבורי או פרסום.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">חשבון והתחברות</h2>
          <p>
            אפשר להיכנס עם דוא"ל וסיסמה או עם חשבון Google. אתם אחראים לשמירה על הסיסמה ועל המכשיר שמחובר לחשבון,
            ולהודיע למנהל הארכיון אם החשבון נחשף.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">תוכן שאתם מעלים</h2>
          <p>
            התמונות והסיפורים שלכם נשארים שלכם. אתם מתחייבים להעלות רק תוכן שיש לכם רשות להשתמש בו, ולכבד את הפרטיות
            של מי שמופיע בתמונות.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">הרשאות ואחריות</h2>
          <p>
            מנהלי הארכיון מחליטים מי מוזמן ומה רמת ההרשאה שלו. כל משתמש אחראי לבחירת רמת הפרטיות של מה שהוא מעלה.
            שיתוף קישור או קובץ שיוצא מהארכיון הוא באחריות המשתף.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">זמינות וגיבוי</h2>
          <p>
            אנחנו משתדלים לשמור על זמינות רציפה, אך אין התחייבות לזמינות מלאה. מומלץ לייצא את הארכיון מדי פעם כגיבוי,
            דרך מסך ההגדרות.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">מחיקת חשבון</h2>
          <p>
            אפשר למחוק את החשבון בכל רגע ממסך ההגדרות. המחיקה מסירה את החשבון ואת התמונות, האלבומים והסיפורים שלכם
            ואינה ניתנת לביטול. אנשים בעץ המשפחתי נשארים, בלי הקישור לחשבון.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">שימוש הוגן</h2>
          <p>
            אין להשתמש בשירות להעלאת תוכן בלתי חוקי, פוגעני או כזה שמפר זכויות יוצרים. הפרה כזו עלולה להביא לחסימת החשבון.
          </p>
        </section>
        <section>
          <h2 className="font-heading text-[20px] font-bold">יצירת קשר</h2>
          <p>
            שאלות על התנאים או על הנתונים: <span className="font-medium">[כתובת דוא"ל ליצירת קשר]</span>.
            אפשר גם לפנות דרך <Link to="/support" className="text-primary hover:underline">עמוד התמיכה</Link>.
          </p>
        </section>
      </div>
    </main>
  );
}