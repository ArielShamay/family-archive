import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// The RTL plugin ships with the app instead of a CDN: MapLibre loads it inside its own
// worker, and a same-origin file is never blocked there. 0.2.3 is the build that works
// with MapLibre 4 (0.3.0 does not); without it Hebrew names are not drawn at all.
import rtlPluginUrl from "@mapbox/mapbox-gl-rtl-text/mapbox-gl-rtl-text.min.js?url";

// Called once, at module level, so every map shares the same plugin.
maplibregl.setRTLTextPlugin(rtlPluginUrl, false);

export default maplibregl;