/**
 * The summer view pinned to the bottom of the backdrop: a sea band, two soft hills,
 * one olive tree and a few wildflowers. Colours come from the tokens in index.css.
 */
export default function SummerLandscape() {
  return (
    <svg
      className="summer-backdrop__landscape"
      viewBox="0 0 1440 320"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="landscape-sea" x="0" y="118" width="1440" height="202" />
      <path
        className="landscape-wave"
        d="M0 136c90-12 180 12 270 0s180-12 270 0 180 12 270 0 180-12 270 0 180 12 270 0 180-12 270 0"
      />
      <path
        className="landscape-hill-1"
        d="M0 214c150-58 320-64 480-14 150 46 250 8 380-2 150-12 300 22 400 12 70-7 130 6 180 14v96H0Z"
      />
      <path
        className="landscape-hill-2"
        d="M0 268c140-40 300-18 470 8 180 28 330-26 520-16 140 8 300 26 450 18v42H0Z"
      />
      <g className="landscape-tree">
        <path className="landscape-trunk" d="M1120 262v-40" />
        <ellipse cx="1120" cy="212" rx="28" ry="21" />
        <ellipse cx="1094" cy="224" rx="17" ry="14" />
        <ellipse cx="1146" cy="224" rx="16" ry="13" />
      </g>
      <g className="landscape-flower">
        <circle cx="360" cy="288" r="5" />
        <circle cx="410" cy="300" r="4" />
        <circle cx="452" cy="290" r="4.5" />
      </g>
    </svg>
  );
}