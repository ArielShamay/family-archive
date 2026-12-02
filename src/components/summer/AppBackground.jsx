import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";
import RotatingBackdrop from "@/components/summer/RotatingBackdrop";

/** The app's living backdrop: family photos drifting past, warm paper, sun glow and grain. */
export default function AppBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 grain overflow-hidden bg-background">
      <div className="absolute inset-0 opacity-[0.1]">
        <Image src={SCENES.picnic} alt="" fittingType="fill" className="h-full w-full" />
      </div>
      <div className="absolute inset-0 opacity-[0.22]">
        <RotatingBackdrop />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/80 to-background" />
      <div className="drift-a absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full bg-sun opacity-20 blur-3xl" />
      <div className="drift-b absolute -left-28 top-1/3 h-[380px] w-[380px] rounded-full bg-sea opacity-15 blur-3xl" />
      <div className="drift-a absolute bottom-0 left-1/3 h-[320px] w-[320px] rounded-full bg-coral opacity-10 blur-3xl" />
    </div>
  );
}