import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, FolderPlus, Images, Map, MapPin, ShieldCheck, Sun, UserRoundCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { linkPersonToUser, listPeople } from "@/lib/people-fns";
import UserAvatar from "@/components/layout/UserAvatar";
import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SLIDES = [
  {
    icon: Images,
    image: SCENES.beach,
    title: "אלבומים ותתי-אלבומים",
    text: "מסדרים את התמונות לפי מקומות, אירועים ותקופות, וכל אלבום מוצג לפי סדר הזמן.",
  },
  {
    icon: Map,
    image: SCENES.galilee,
    title: "מפת המשפחה",
    text: "כל התמונות על מפת העולם, לפי המקום שבו צולמו, וגם ציר זמן אחד לכל הארכיון.",
  },
  {
    icon: ShieldCheck,
    image: SCENES.picnic,
    title: "הזיכרונות שמורים ופרטיים",
    text: "הארכיון סגור למשפחה בלבד. הקבצים המקוריים נשמרים בבטחה, ואתם בוחרים מי רואה כל אלבום וכל תמונה.",
  },
];

const START_STEPS = [
  { icon: FolderPlus, title: "פותחים אלבום", text: "לטיול, לחג או לתקופה" },
  { icon: Images, title: "מוסיפים תמונות", text: "מהגלריה, כמה שבא" },
  { icon: MapPin, title: "מסמנים מקום", text: "והאלבום עולה על המפה" },
];

const NONE = "__none";

export default function WelcomeFlow({ user, onDone }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user.display_name || user.full_name || "");
  const [avatar, setAvatar] = useState(null);
  const [personId, setPersonId] = useState(NONE);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const { data: people = [] } = useQuery({ queryKey: ["people", "list"], queryFn: () => listPeople(), enabled: step === 1 });

  async function saveProfile() {
    setBusy(true);
    const patch = { display_name: name.trim() || user.full_name };
    if (avatar) patch.avatar_uri = (await base44.integrations.Core.UploadPrivateFile({ file: avatar })).file_uri;
    await base44.auth.updateMe(patch);
    setBusy(false);
    setStep(1);
  }

  async function savePerson() {
    if (personId !== NONE) {
      try {
        await linkPersonToUser({ data: { personId } });
      } catch {
        /* linking can be done later from settings */
      }
    }
    setStep(2);
  }

  async function finish() {
    await base44.auth.updateMe({ onboarded: true });
    onDone();
  }

  const slide = SLIDES[step - 2];
  const last = step === SLIDES.length + 1;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/70 backdrop-blur-xl" dir="rtl">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <Image src={SCENES.picnic} alt="" fittingType="fill" className="h-full w-full opacity-[0.16]" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/90 to-background" />
      </div>

      <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col px-4 py-6">
        <div className="mb-5 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
              <Sun className="h-4 w-4" />
            </span>
            <span className="font-display text-[17px] font-semibold">הארכיון המשפחתי</span>
          </span>
          <button
            type="button"
            onClick={finish}
            className="h-11 rounded-full px-4 text-[15px] text-muted-foreground transition-colors hover:bg-secondary"
          >
            דילוג
          </button>
        </div>

        <div className="rounded-3xl border border-border/70 bg-card/90 p-5 shadow-polaroid backdrop-blur">
          {step === 0 ? (
            <div className="space-y-5">
              <h1 className="font-display text-[27px] leading-tight">איך קוראים לך במשפחה?</h1>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => input.current?.click()} className="relative" aria-label="בחירת תמונת פרופיל">
                  <UserAvatar
                    user={{ display_name: name }}
                    url={avatar ? URL.createObjectURL(avatar) : null}
                    className="h-20 w-20 text-2xl ring-4 ring-sun/40"
                  />
                  <span className="absolute -bottom-1 -left-1 flex h-8 w-8 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
                    <Camera className="h-4 w-4" />
                  </span>
                </button>
                <span className="text-[14px] text-muted-foreground">תמונת פרופיל (לא חובה)</span>
                <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => setAvatar(e.target.files?.[0] || null)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="family-name">השם שיופיע לכולם</Label>
                <Input
                  id="family-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="למשל: סבתא רותי"
                  className="h-12 rounded-2xl text-[17px]"
                />
              </div>
              <Button onClick={saveProfile} disabled={busy} className="h-12 w-full rounded-full text-[17px]">
                {busy ? "שומר…" : "המשך"}
              </Button>
            </div>
          ) : step === 1 ? (
            <div className="space-y-5">
              <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
                <UserRoundCheck className="h-9 w-9" />
              </span>
              <h1 className="font-display text-[25px] leading-tight">מי אני בעץ המשפחה?</h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                אם כבר יש לכם אדם בעץ, אפשר לקשר אליו את החשבון וכל התמונות שתויגו יופיעו בדף שלכם.
              </p>
              <Select value={personId} onValueChange={setPersonId} dir="rtl">
                <SelectTrigger className="h-12 w-full rounded-2xl text-[16px]" aria-label="מי אני בעץ">
                  <SelectValue placeholder="בחירת האדם" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>עוד לא עכשיו</SelectItem>
                  {people.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={savePerson} className="h-12 w-full rounded-full text-[17px]">
                המשך
              </Button>
            </div>
          ) : (
            <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
              <div className="relative -mx-5 -mt-5 mb-4 h-40 overflow-hidden rounded-t-3xl">
                <Image src={slide.image} alt="" fittingType="fill" className="ken-burns h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" />
                <span className="absolute bottom-3 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-golden-hour text-ink shadow-sun">
                  <slide.icon className="h-5 w-5" />
                </span>
              </div>

              <h1 className="font-display text-[24px] leading-tight">{slide.title}</h1>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{slide.text}</p>

              {last && (
                <ol className="mt-4 grid gap-2">
                  {START_STEPS.map((item, i) => (
                    <motion.li
                      key={item.title}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.12 }}
                      className="flex items-center gap-2.5 rounded-2xl bg-secondary/60 p-2.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-golden-hour text-[13px] font-bold text-ink">
                        {i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold leading-tight">{item.title}</span>
                        <span className="block text-[12px] leading-tight text-muted-foreground">{item.text}</span>
                      </span>
                    </motion.li>
                  ))}
                </ol>
              )}

              <div className="mt-4 flex justify-center gap-2" aria-hidden>
                {SLIDES.map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      i === step - 2 ? "w-6 bg-coral" : "w-2 bg-border"
                    }`}
                  />
                ))}
              </div>
              <Button onClick={() => (step < SLIDES.length + 1 ? setStep(step + 1) : finish())} className="mt-4 h-12 w-full rounded-full text-[17px]">
                {step < SLIDES.length + 1 ? "הבא" : "בואו נתחיל"}
              </Button>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}