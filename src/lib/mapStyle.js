// The family map's own minimal vector style: warm sandy land, blue water, grey roads,
// and Hebrew names (name:he) from OpenFreeMap / OpenMapTiles.
// No buildings, no points of interest and no street names on purpose: the map only has
// to show roughly where a photo was taken.

const NAME = ["coalesce", ["get", "name:he"], ["get", "name"]];

export const MAP_ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";

export const mapStyle = () => ({
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    omt: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
      attribution: MAP_ATTRIBUTION,
    },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#E9DCC3" } },
    {
      id: "green",
      type: "fill",
      source: "omt",
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "farmland"]]],
      paint: { "fill-color": "#D9D8B0", "fill-opacity": 0.5 },
    },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": "#8EC5E8" } },
    {
      id: "river",
      type: "line",
      source: "omt",
      "source-layer": "waterway",
      minzoom: 9,
      paint: { "line-color": "#8EC5E8", "line-width": 1.2 },
    },
    {
      id: "roads-minor",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary"]]],
      paint: { "line-color": "#C9C6C0", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.8, 16, 3] },
    },
    {
      id: "roads-primary",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 9,
      filter: ["==", ["get", "class"], "primary"],
      paint: { "line-color": "#AAA6A0", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 15, 3.5] },
    },
    {
      id: "roads-major",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 5,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk"]]],
      paint: {
        "line-color": "#8F8B85",
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 10, 1.6, 15, 4.5],
      },
    },
    {
      id: "border",
      type: "line",
      source: "omt",
      "source-layer": "boundary",
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: { "line-color": "#8A6F5A", "line-width": 1.3, "line-dasharray": [3, 2] },
    },
    {
      id: "sea-name",
      type: "symbol",
      source: "omt",
      "source-layer": "water_name",
      layout: { "text-field": NAME, "text-font": ["Noto Sans Italic"], "text-size": 13 },
      paint: { "text-color": "#3E7CA8", "text-halo-color": "rgba(255,255,255,0.6)", "text-halo-width": 1 },
    },
    {
      id: "countries",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      maxzoom: 7,
      filter: ["==", ["get", "class"], "country"],
      layout: { "text-field": NAME, "text-font": ["Noto Sans Bold"], "text-size": 13 },
      paint: { "text-color": "#7A6450", "text-halo-color": "#fff", "text-halo-width": 1.2 },
    },
    {
      id: "villages",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 11,
      filter: ["in", ["get", "class"], ["literal", ["village", "suburb"]]],
      layout: { "text-field": NAME, "text-font": ["Noto Sans Regular"], "text-size": 12 },
      paint: { "text-color": "#5A544E", "text-halo-color": "#fff", "text-halo-width": 1.2 },
    },
    {
      id: "cities",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 11, 10, 15],
        "symbol-sort-key": ["get", "rank"],
      },
      paint: { "text-color": "#3A3632", "text-halo-color": "rgba(255,255,255,0.9)", "text-halo-width": 1.4 },
    },
  ],
});