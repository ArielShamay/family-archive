import RotatingBackdrop from "@/components/summer/RotatingBackdrop";

/**
 * The family's own photos drifting over the summer sky, washed warm so they join the
 * palette and never fight the text. The landscape below stays clear of them.
 */
export default function AppBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 bottom-[20vh] -z-10 overflow-hidden">
      <div className="absolute inset-0 opacity-60">
        <RotatingBackdrop />
      </div>
    </div>
  );
}