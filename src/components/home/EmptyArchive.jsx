import { motion } from "framer-motion";
import { FolderPlus, Images, MapPin, Plus } from "lucide-react";
import { Image } from "@/components/ui/image";
import { SCENES } from "@/lib/scenery";
import { Button } from "@/components/ui/button";

const POLAROIDS = [
  { src: SCENES.beach, rotate: -9, offset: -52, delay: 0.15 },
  { src: SCENES.galilee, rotate: 3, offset: 0, delay: 0.3 },
  { src: SCENES.picnic, rotate: 11, offset: 52, delay: 0.45 },
];

const STEPS = [
  { icon: FolderPlus, title: "פותחים אלבום", text: "לטיול, לחג או לתקופה" },
  { icon: Images, title: "מוסיפים תמונות", text: "מהגלריה, כמה שבא לכם" },
  { icon: MapPin, title: "מסמנים מקום", text: "והאלבום עולה על המפה" },
];

/** Zero photos should still feel like the first page of a summer album. */
export default function EmptyArchive({ canAdd, onAdd }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-polaroid">
      <div className="relative h-48 w-full overflow-hidden">
        <Image src={SCENES.picnic} alt="" fittingType="fill" className="ken-burns h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/25 to-transparent" />

        {/* polaroids falling onto the picnic */}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-center">
          {POLAROIDS.map((shot, i) => (
            <motion.div
              key={i}
              initial={{ y: -70, opacity: 0, rotate: shot.rotate - 16, x: shot.offset }}
              animate={{ y: 0, opacity: 1, rotate: shot.rotate, x: shot.offset }}
              transition={{ type: "spring", stiffness: 120, damping: 14, delay: shot.delay }}
              style={{ zIndex: 10 - i }}
              className="relative -mb-6 h-24 w-[76px] shrink-0 rounded-[6px] border border-black/5 bg-paper p-1.5 pb-3 shadow-polaroid"
            >
              <span aria-hidden className="tape !h-3 !w-10" />
              <div className="h-full w-full overflow-hidden rounded-[3px] bg-secondary">
                <Image src={shot.src} alt="" fittingType="fill" className="h-full w-full" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="px-4 pb-5 pt-8 text-center">
        <h2 className="font-display text-[25px] leading-tight">עוד אין כאן אלבומים</h2>
        <p className="mx-auto mt-1 max-w-sm text-[14px] leading-snug text-muted-foreground">
          מתחילים בזיכרון אחד, וכל השאר כבר יסתדר.
        </p>

        <ol className="mx-auto mt-4 grid max-w-md gap-2 text-right sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <motion.li
              key={step.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 + i * 0.12, duration: 0.35 }}
              className="flex items-start gap-2 rounded-2xl bg-secondary/60 p-2.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-golden-hour text-[13px] font-bold text-ink">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight">{step.title}</span>
                <span className="block text-[12px] leading-tight text-muted-foreground">{step.text}</span>
              </span>
            </motion.li>
          ))}
        </ol>

        {canAdd && (
          <Button onClick={onAdd} className="mt-5 h-12 rounded-full px-7 text-[17px] [&_svg]:size-5">
            <Plus />
            אלבום חדש
          </Button>
        )}
      </div>
    </div>
  );
}