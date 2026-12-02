import * as SliderPrimitive from "@radix-ui/react-slider";

const THUMB =
  "block h-5 w-5 rounded-full border-2 border-primary bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function YearRangeSlider({ min, max, value, onChange }) {
  if (!(max > min)) return null;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">טווח שנים</span>
        <span className="font-medium tabular-nums" dir="ltr">
          {value[0]} — {value[1]}
        </span>
      </div>
      <SliderPrimitive.Root
        dir="rtl"
        min={min}
        max={max}
        step={1}
        value={value}
        onValueChange={onChange}
        minStepsBetweenThumbs={0}
        aria-label="סינון לפי שנים"
        className="relative flex h-10 w-full touch-none select-none items-center"
      >
        <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-primary/20">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className={THUMB} aria-label="משנת" />
        <SliderPrimitive.Thumb className={THUMB} aria-label="עד שנת" />
      </SliderPrimitive.Root>
    </div>
  );
}