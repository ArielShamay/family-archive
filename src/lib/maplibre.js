import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Hebrew labels need MapLibre's RTL plugin. 0.2.3 is the build that works with MapLibre 4
// (0.3.0 does not); without it Hebrew names are not drawn at all.
// Called once, at module level, so every map shares the same plugin.
maplibregl.setRTLTextPlugin(
  "https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.min.js",
  false,
);

export default maplibregl;