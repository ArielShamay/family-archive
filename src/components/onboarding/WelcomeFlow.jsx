import { useRef, useState } from "react";
import { Camera, Images, Map, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import UserAvatar from "@/components/layout/UserAvatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const SLIDES = [
  { icon: Images, title: "אלבומים ותתי-אלבומים", text: "מסדרים את התמונות לפי מקומות, אירועים ותקופות, וכל אלבום מוצג לפי סדר הזמן." },
  { icon: Map, title: "מפת המשפחה", text: "בקרוב: כל התמונות על מפת העולם, לפי המקום שבו צולמו." },
  { icon: ShieldCheck, title: "הזיכרונות שמורים ופרטיים", text: "הארכיון סגור למשפחה בלבד. הקבצים המקוריים נשמרים בבטחה, ואתם בוחרים מי רואה כל אלבום וכל תמונה." },
];

export default function WelcomeFlow({ user, onDone }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user.display_name || user.full_name || "");
  const [avatar, setAvatar] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  async function saveProfile() {
    setBusy(true);
    const patch = { display_name: name.trim() || user.full_name };
    if (avatar) patch.avatar_uri = (await base44.integrations.Core.UploadPrivateFile({ file: avatar })).file_uri;
    await base44.auth.updateMe(patch);
    setBusy(false);
    setStep(1);
  }

  async function finish() {
    await base44.auth.updateMe({ onboarded: true });
    onDone();
  }

  const slide = SLIDES[step - 1];
  return (
    <div className="fixed inset-0 z-50 bg-background flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md">
        <div className="flex justify-between items-center mb-8">
          <span className="font-heading font-bold text-lg">הארכיון המשפחתי</span>
          <button type="button" onClick={finish} className="h-12 px-3 rounded-md text-muted-foreground hover:bg-secondary">דילוג</button>
        </div>
        {step === 0 ? (
          <div className="space-y-6">
            <h1 className="font-heading font-bold text-[32px] leading-tight">איך קוראים לך במשפחה?</h1>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => input.current?.click()} className="relative" aria-label="בחירת תמונת פרופיל">
                <UserAvatar user={{ display_name: name }} url={avatar ? URL.createObjectURL(avatar) : null} className="h-20 w-20 text-2xl" />
                <span className="absolute -bottom-1 -left-1 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <span className="text-muted-foreground">תמונת פרופיל (לא חובה)</span>
              <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => setAvatar(e.target.files?.[0] || null)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="family-name">השם שיופיע לכולם</Label>
              <Input id="family-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: סבתא רותי" className="h-12 text-[17px]" />
            </div>
            <Button onClick={saveProfile} disabled={busy} className="w-full h-12 text-[17px] rounded-md">{busy ? "שומר..." : "המשך"}</Button>
          </div>
        ) : (
          <div className="text-center space-y-5">
            <span className="mx-auto h-24 w-24 rounded-full bg-accent text-accent-foreground flex items-center justify-center">
              <slide.icon className="h-12 w-12" />
            </span>
            <h1 className="font-heading font-bold text-[28px]">{slide.title}</h1>
            <p className="text-muted-foreground text-[17px]">{slide.text}</p>
            <div className="flex justify-center gap-2" aria-hidden="true">
              {SLIDES.map((_, i) => <span key={i} className={`h-2 rounded-full transition-all duration-200 ${i === step - 1 ? "w-6 bg-primary" : "w-2 bg-border"}`} />)}
            </div>
            <Button onClick={() => (step < SLIDES.length ? setStep(step + 1) : finish())} className="w-full h-12 text-[17px] rounded-md">
              {step < SLIDES.length ? "הבא" : "בואו נתחיל"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}