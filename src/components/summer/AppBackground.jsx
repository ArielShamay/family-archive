import RotatingBackdrop from "@/components/summer/RotatingBackdrop";

/**
 * The system background, with the family's own photos drifting behind it at a whisper
 * so the page stays calm and text keeps full contrast.
 */
export default function AppBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background">
      <div className="absolute inset-0 opacity-[0.07]">
        <RotatingBackdrop />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
    </div>
  );
}