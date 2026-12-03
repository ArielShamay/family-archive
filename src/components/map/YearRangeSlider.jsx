import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";

const Thumb = () => (
  <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full border-2 border-primary bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
);

/** Two thumbs over the years the pinned albums cover, so the map shows one period at a time. */
export default function YearRangeSlider({ min, max, value, onChange, className = "" }) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return null;
  const [from, to] = value;
  const full = from <= min && to >= max;

  return (
    <div className={`material rounded-2xl px-4 py-3 ${className}`}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold">סינון לפי שנים</span>
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {full ? "כל השנים" : `${from}–${to}`}
        </span>
      </div>
      <SliderPrimitive.Root
        className="relative flex h-6 w-full touch-none select-none items-center"
        min={min}
        max={max}
        step={1}
        value={[from, to]}
        onValueChange={onChange}
        aria-label="סינון אלבומים לפי שנים"
      >
        <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-primary/20">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        <Thumb />
        <Thumb />
      </SliderPrimitive.Root>
      {!full && (
        <button
          type="button"
          onClick={() => onChange([min, max])}
          className="mt-1 text-[12px] font-medium text-primary"
        >
          הצגת כל השנים
        </button>
      )}
    </div>
  );
}