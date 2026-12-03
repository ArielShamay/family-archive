import { Moon, Smartphone, Sun, Sunrise } from "lucide-react";
import { THEME_OPTIONS } from "@/lib/theme";
import { useTheme } from "@/lib/ThemeContext";
import { cn } from "@/lib/utils";

const ICONS = { system: Smartphone, light: Sun, dark: Moon, auto: Sunrise };

export default function ThemeCard() {
  const { preference, resolved, setPreference } = useTheme();

  return (
    <section className="rounded-3xl border border-border/70 bg-card p-4 shadow-polaroid">
      <h2 className="font-display text-[21px] font-semibold">מצב תצוגה</h2>
      <p className="mt-1 text-[14px] leading-snug text-muted-foreground">
        "לפי המכשיר" הולך אחרי מצב התצוגה של המכשיר, ו"לפי השעה" עובר לליל קיץ אחרי השקיעה בישראל.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="מצב תצוגה">
        {THEME_OPTIONS.map((option) => {
          const Icon = ICONS[option.key];
          const on = preference === option.key;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPreference(option.key)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border p-3 text-[14px] font-medium transition-all duration-200",
                on
                  ? "border-transparent bg-golden-hour text-ink shadow-sun"
                  : "border-border/70 bg-secondary/50 text-muted-foreground hover:text-ink",
              )}
            >
              <Icon className="h-5 w-5" />
              {option.label}
              <span className={cn("text-[11px] font-normal", on ? "text-ink/70" : "text-muted-foreground/80")}>
                {option.hint}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">
        עכשיו: {resolved === "dark" ? "ליל קיץ" : "קיץ בהיר"}
      </p>
    </section>
  );
}