import { motion, useScroll, useTransform } from "framer-motion";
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

  // The sun drifts along a shallow arc as the page scrolls.
  const { scrollY } = useScroll();
  const sunX = useTransform(scrollY, [0, 420], [0, -26]);
  const sunY = useTransform(scrollY, [0, 420], [0, 20]);
  const sunScale = useTransform(scrollY, [0, 420], [1, 0.9]);

  return (
    <section
      className={cn("relative grain overflow-hidden rounded-3xl", className)}
      style={{ backgroundImage: sky.gradient, color: sky.ink }}
    >
      {/* Fully inside the card: a soft glow with a solid core, never clipped by the corner. */}
      <motion.div
        aria-hidden
        style={{ x: sunX, y: sunY, scale: sunScale }}
        className="pointer-events-none absolute left-5 top-5 h-[72px] w-[72px]"
      >
        <span
          className="absolute -inset-7 rounded-full blur-2xl"
          style={{
            background: `radial-gradient(circle, ${sky.orb} 0%, rgba(255,255,255,0) 72%)`,
            opacity: night ? 0.55 : 0.8,
          }}
        />
        <span
          className="floaty absolute inset-0 rounded-full"
          style={{
            background: `radial-gradient(circle at 34% 30%, #FFFFFF 0%, ${sky.orb} 42%, ${sky.orb} 72%, rgba(255,255,255,0.15) 100%)`,
            boxShadow: `0 0 28px ${sky.orb}, inset 0 0 12px rgba(255,255,255,0.65)`,
          }}
        />
      </motion.div>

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