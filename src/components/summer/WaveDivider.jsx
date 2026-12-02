import { cn } from "@/lib/utils";

/** A soft sea wave that separates sections. */
export default function WaveDivider({ className, tone = "text-secondary" }) {
  return (
    <div aria-hidden className={cn("relative -mx-4 overflow-hidden lg:-mx-8", className)}>
      <svg
        viewBox="0 0 1440 56"
        preserveAspectRatio="none"
        className={cn("wave-slide h-9 w-[104%]", tone)}
        fill="currentColor"
      >
        <path d="M0,30 C220,58 420,2 700,18 C960,33 1200,58 1440,22 L1440,56 L0,56 Z" />
        <path
          d="M0,40 C260,62 500,14 760,26 C1010,38 1230,58 1440,34 L1440,56 L0,56 Z"
          opacity="0.55"
        />
      </svg>
    </div>
  );
}