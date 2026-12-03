import { cn } from "@/lib/utils";

/** The page header. iOS large-title treatment: no card, no decoration, just type and space. */
export default function SkyHeader({ className, children }) {
  return (
    <section className={cn("relative", className)}>
      <div className="pb-1 pt-2">{children}</div>
    </section>
  );
}