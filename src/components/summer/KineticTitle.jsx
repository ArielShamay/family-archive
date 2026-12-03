import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Display type that settles in word by word — a short, calm fade and rise. */
export default function KineticTitle({ text, className, as = "h1", delay = 0 }) {
  const Tag = as;
  const words = String(text).split(" ").filter(Boolean);

  return (
    <Tag className={cn("font-display", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline">
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className="inline-block overflow-hidden align-bottom">
            <motion.span
              className="inline-block"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1], delay: delay + i * 0.04 }}
            >
              {word}
              {i < words.length - 1 ? "\u00A0" : ""}
            </motion.span>
          </span>
        ))}
      </span>
    </Tag>
  );
}