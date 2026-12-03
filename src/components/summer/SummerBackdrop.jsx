import SummerLandscape from "@/components/summer/SummerLandscape";

// Fixed positions, so the server and the browser paint the same sky.
const STARS = [
  [12, 18], [24, 9], [37, 22], [46, 12], [58, 20], [67, 8],
  [76, 24], [84, 14], [91, 27], [31, 33], [53, 31], [72, 36],
];

/**
 * One fixed layer behind the whole app: summer sky, sun, drifting clouds,
 * a few half-remembered polaroids and the view along the bottom.
 * In the evening theme it turns into a night sky with stars.
 */
export default function SummerBackdrop() {
  return (
    <div aria-hidden className="summer-backdrop">
      <div className="summer-backdrop__sun" />

      <div className="summer-backdrop__stars">
        {STARS.map(([left, top], i) => (
          <span key={i} className="summer-backdrop__star" style={{ left: `${left}%`, top: `${top}%` }} />
        ))}
      </div>

      <div className="absolute inset-0">
        <span className="summer-backdrop__cloud cloud-1" />
        <span className="summer-backdrop__cloud cloud-2" />
        <span className="summer-backdrop__cloud cloud-3" />
        <span className="summer-backdrop__cloud cloud-4" />
      </div>

      <div className="summer-backdrop__memories">
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="memory-frame">
            <span className="memory-frame__inner" />
          </span>
        ))}
      </div>

      <SummerLandscape />
    </div>
  );
}