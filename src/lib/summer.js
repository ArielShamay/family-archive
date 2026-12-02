import { useEffect, useState } from "react";

/* Motion tokens: one vocabulary for springs, durations and stagger. */
export const SPRING_GENTLE = { type: "spring", stiffness: 130, damping: 20, mass: 0.9 };
export const SPRING_BOUNCY = { type: "spring", stiffness: 340, damping: 20, mass: 0.7 };
export const DUR = { fast: 0.15, base: 0.28, slow: 0.6 };
export const STAGGER = 0.04;

export const HEBREW_DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export function haptic(ms = 10) {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* haptics are a bonus, never a failure */
  }
}

export function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Stable -3°..3° tilt for a card, so the same album always sits the same way. */
export function rotationFor(seed = "") {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 997;
  return ((h % 61) / 60) * 6 - 3;
}

export function timeOfDay(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "noon";
  if (hour >= 17 && hour < 20) return "golden";
  return "night";
}

export const SKY = {
  morning: {
    label: "בוקר",
    gradient: "linear-gradient(180deg, #BFE3F7 0%, #FFE7CC 58%, #FFF8EE 100%)",
    ink: "#2A1F17",
    orb: "#FFD27A",
  },
  noon: {
    label: "צהריים",
    gradient: "linear-gradient(180deg, #8FD3F4 0%, #4FC3D9 48%, #FFF8EE 100%)",
    ink: "#122A31",
    orb: "#FFF2B0",
  },
  golden: {
    label: "שעת זהב",
    gradient: "linear-gradient(180deg, #FFD27A 0%, #FF9A6B 48%, #F2546B 100%)",
    ink: "#2A1F17",
    orb: "#FFF6DC",
  },
  night: {
    label: "לילה",
    gradient: "linear-gradient(180deg, #0D1B2A 0%, #13293D 55%, #1E3A52 100%)",
    ink: "#FFF1E0",
    orb: "#FFE9B8",
  },
};

/** The hour in Israel, whatever timezone the visitor's device is set to. */
export function israelHour(date = new Date()) {
  try {
    return Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jerusalem" }).format(date),
    );
  } catch {
    return date.getHours();
  }
}

/** Resolves after mount so the server never guesses the visitor's hour. */
export function useTimeOfDay() {
  const [tod, setTod] = useState("noon");
  useEffect(() => {
    const set = () => setTod(timeOfDay(israelHour()));
    set();
    const id = setInterval(set, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return tod;
}

export function greetingFor(name, tod) {
  const who = name ? `, ${name}` : "";
  if (tod === "morning") return `בוקר טוב${who}`;
  if (tod === "noon") return `צהריים טובים${who}`;
  if (tod === "golden") return `אחר צהריים שקט${who}`;
  return `ערב טוב${who}`;
}

export function firstNameOf(user) {
  const raw = user?.display_name || user?.full_name || user?.email || "";
  return String(raw).split(/[\s@]/)[0] || "";
}