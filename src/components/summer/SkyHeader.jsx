import { SKY } from "@/lib/summer";
import { cn } from "@/lib/utils";

const STARS = [
  [12, 18, 3], [26, 42, 2], [41, 12, 2], [55, 30, 3], [68, 16, 2],
  [78, 44, 2], [88, 22, 3], [34, 62, 2], [62, 66, 2], [18, 72, 2],
];

/** A living sky: its gradient follows the real hour, with a sun or a starfield. */
export default function SkyHeader({ tod = "noon", className, children }) {
  const sky = SKY[tod] || SKY.noon;
  const night = tod === "night";

  return (
    <section
      className={cn("relative grain overflow-hidden rounded-3xl", className)}
      style={{ backgroundImage: sky.gradient, color: sky.ink }}
    >
      <div
        className="floaty pointer-events-none absolute -top-12 left-6 h-28 w-28 rounded-full blur-[1px]"
        style={{
          background: `radial-gradient(circle at 35% 32%, ${sky.orb} 0%, ${sky.orb} 42%, rgba(255,255,255,0) 72%)`,
          opacity: night ? 0.75 : 0.95,
        }}
      />
      {night && (
        <div className="pointer-events-none absolute inset-0">
          {STARS.map(([x, y, s], i) => (
            <span
              key={i}
              className="twinkle absolute rounded-full bg-white"
              style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${i * 0.32}s` }}
            />
          ))}
        </div>
      )}
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-white opacity-20 blur-3xl" />
      <div className="relative px-5 py-6 lg:px-8 lg:py-8">{children}</div>
    </section>
  );
}