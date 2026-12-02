import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useFamily } from "@/lib/queries";
import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";

const BRANCHES = ["M50 11 V20 M16 20 H84 M16 20 V31 M50 20 V31 M84 20 V31"];
const NODES = [
  [50, 9],
  [16, 33],
  [50, 33],
  [84, 33],
];

function initial(name) {
  return String(name || "?").trim().charAt(0);
}

/** The family tile: real faces when there are people, a warm scene and a living tree when not. */
export default function PeopleTile() {
  const { data: family = [] } = useFamily();
  const faces = family.filter((member) => member.avatar_url).slice(0, 3);
  const shown = faces.length ? faces : family.slice(0, 3);

  return (
    <Link
      to="/tree"
      className="group relative flex min-h-[104px] flex-col justify-end overflow-hidden rounded-3xl border border-border/60 shadow-polaroid"
    >
      <Image
        src={SCENES.beach}
        alt=""
        fittingType="fill"
        className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/5" />

      {/* a small animated family-tree line drawing */}
      <svg
        viewBox="0 0 100 44"
        aria-hidden
        className="absolute left-3 top-2 h-11 w-24 text-white/80"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        {BRANCHES.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.1, delay: 0.25 + i * 0.15, ease: "easeInOut" }}
          />
        ))}
        {NODES.map(([cx, cy], i) => (
          <motion.circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r={i === 0 ? 3.4 : 2.8}
            className="fill-white/90 stroke-none"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.5 + i * 0.12 }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
          />
        ))}
      </svg>

      <div className="relative flex items-end justify-between gap-2 p-4 text-white">
        <div className="min-w-0">
          <span className="font-display text-[18px]">אנשים</span>
          <span className="block text-[12px] opacity-90">
            {family.length ? `${family.length} בני משפחה` : "עץ המשפחה"}
          </span>
        </div>

        {shown.length > 0 && (
          <div className="flex shrink-0 items-center" aria-hidden>
            {shown.map((member, i) => (
              <motion.span
                key={member.id || member.email || i}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.2 + i * 0.1 }}
                style={{ marginInlineStart: i === 0 ? 0 : -10, zIndex: 10 - i }}
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-golden-hour text-[14px] font-semibold text-ink ring-2 ring-white/80 shadow-sm"
              >
                {member.avatar_url ? (
                  <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  initial(member.name)
                )}
              </motion.span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}