import { motion } from "framer-motion";
import { SPRING_BOUNCY } from "@/lib/summer";
import { cn } from "@/lib/utils";

/** Big display type that settles in word by word. */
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
              initial={{ y: "0.85em", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ ...SPRING_BOUNCY, delay: delay + i * 0.055 }}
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