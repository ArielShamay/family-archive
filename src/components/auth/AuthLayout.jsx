import { motion } from "framer-motion";
import { Image } from "@/components/ui/image";
import KineticTitle from "@/components/summer/KineticTitle";
import { SCENES } from "@/lib/scenery";
import { SPRING_BOUNCY } from "@/lib/summer";

// A few polaroids that drop onto the beach behind the card.
const DROPS = [
  { src: SCENES.picnic, className: "left-[5%] top-[13%] w-[176px]", rot: -7, delay: 0.25 },
  { src: SCENES.galilee, className: "right-[7%] top-[26%] w-[158px]", rot: 6, delay: 0.4 },
  { src: SCENES.night, className: "left-[13%] bottom-[9%] w-[142px]", rot: 4, delay: 0.55 },
];

const DUST = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 23) % 88}%`,
  size: 3 + (i % 4),
  delay: (i % 7) * 0.5,
}));

/** Full-screen summer hero shared by every auth page. */
export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute inset-0 -z-10">
        <Image src={SCENES.beach} alt="" fittingType="fill" className="ken-burns h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#2A1F17]/20 via-[#2A1F17]/40 to-[#2A1F17]/75" />
        <div className="grain absolute inset-0" />
        {DUST.map((d, i) => (
          <span
            key={i}
            className="floaty absolute rounded-full bg-white/70 blur-[1px]"
            style={{ left: d.left, top: d.top, width: d.size, height: d.size, animationDelay: `${d.delay}s` }}
          />
        ))}
      </div>

      {DROPS.map((p, i) => (
        <motion.div
          key={i}
          aria-hidden
          className={`pointer-events-none absolute hidden md:block ${p.className}`}
          initial={{ y: -60, opacity: 0, rotate: 0 }}
          animate={{ y: 0, opacity: 1, rotate: p.rot }}
          transition={{ ...SPRING_BOUNCY, delay: p.delay }}
        >
          <div className="rounded-[10px] bg-paper p-2 pb-6 shadow-polaroid">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[6px]">
              <Image src={p.src} alt="" fittingType="fill" className="h-full w-full" />
            </div>
          </div>
        </motion.div>
      ))}

      <div className="relative w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-golden-hour text-ink shadow-sun">
            <Icon className="h-7 w-7" aria-hidden="true" />
          </span>
          <KineticTitle text={title} className="text-[36px] leading-none drop-shadow-md md:text-[42px]" />
          {subtitle && <p className="mt-2 text-[15px] text-white/85">{subtitle}</p>}
        </div>
        <div className="glass-strong rounded-3xl p-6 text-foreground md:p-8">{children}</div>
        {footer && <p className="mt-5 text-center text-sm text-white/85">{footer}</p>}
      </div>
    </div>
  );
}