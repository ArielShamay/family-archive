import { useEffect, useRef } from "react";
import maplibregl from "@/lib/maplibre";
import { mapStyle } from "@/lib/mapStyle";
import { ISRAEL_VIEW } from "@/lib/mapConfig";

const EMPTY = { type: "FeatureCollection", features: [] };
const ALBUM_FONT = ["Noto Sans Bold"];
const PLACE_FONT = ["Noto Sans Bold"];
const PIN = "#D9663F";
const CLUSTER = "#E9A85C";
const TINT = "#0A84FF";

// A year range narrows the pins before they reach the source, so the clusters count only
// what is shown. An album with no date at all is hidden while a range is active.
const inYears = (album, range) => {
  if (!range) return true;
  const from = Number.isFinite(album.y0) ? album.y0 : album.y1;
  const to = Number.isFinite(album.y1) ? album.y1 : album.y0;
  if (!Number.isFinite(from) || !Number.isFinite(to)) return false;
  return to >= range[0] && from <= range[1];
};

const albumFeatures = (albums, range) => ({
  type: "FeatureCollection",
  features: (albums || [])
    .filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lng) && inYears(a, range))
    .map((a) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [a.lng, a.lat] },
      properties: { id: a.id, name: a.name || "" },
    })),
});

const onePoint = (lat, lng, properties = {}) =>
  Number.isFinite(lat) && Number.isFinite(lng)
    ? {
        type: "FeatureCollection",
        features: [{ type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties }],
      }
    : EMPTY;

/**
 * The album map. One MapLibre instance lives for the whole page; albums are one clustered
 * GeoJSON source, so hundreds of albums stay fast and dragging never rebuilds anything.
 */
export default function AlbumMap({ albums, selectedId, view, yearRange, onSelect, onCluster, onMoveEnd, searchedPlace }) {
  const holder = useRef(null);
  const map = useRef(null);
  const ready = useRef(false);
  const appliedView = useRef(null);
  const latest = useRef({ albums, yearRange, selectedId, searchedPlace, onSelect, onCluster, onMoveEnd });
  latest.current = { albums, yearRange, selectedId, searchedPlace, onSelect, onCluster, onMoveEnd };

  // Create the map once. Re-renders never touch it; unmount removes it.
  useEffect(() => {
    const instance = new maplibregl.Map({
      container: holder.current,
      style: mapStyle(),
      center: [ISRAEL_VIEW.lng, ISRAEL_VIEW.lat],
      zoom: ISRAEL_VIEW.zoom,
      minZoom: 2,
      maxZoom: 17,
      // Zooming out fast never leaves an empty white margin: the world repeats, and anything
      // past the widest bounds shows the style's own sand background.
      maxBounds: [
        [-179.9, -60],
        [179.9, 78],
      ],
      renderWorldCopies: true,
      // Added by hand below, so the credit shares the left corner with the zoom buttons.
      attributionControl: false,
      // Flat and north-up, and one finger always drags the map.
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    map.current = instance;
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();

    // Zoom buttons for a mouse: a trackpad has no pinch. Positioned by CSS, see index.css.
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    // The credit goes in the same corner, right under the zoom buttons: it is required by the
    // licence and must never end up hidden behind a card at the bottom of the map.
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "top-left");

    instance.on("load", () => {
      instance.addSource("albums", {
        type: "geojson",
        data: albumFeatures(latest.current.albums, latest.current.yearRange),
        cluster: true,
        clusterRadius: 50,
        clusterMaxZoom: 15,
      });
      instance.addSource("album-selected", { type: "geojson", data: EMPTY });
      instance.addSource("album-place", { type: "geojson", data: EMPTY });

      // An area with several albums: one circle with how many.
      instance.addLayer({
        id: "album-clusters",
        type: "circle",
        source: "albums",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": CLUSTER,
          "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 1, 16, 10, 21, 50, 28],
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2.5,
        },
      });
      instance.addLayer({
        id: "album-cluster-count",
        type: "symbol",
        source: "albums",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ALBUM_FONT,
          "text-size": 13,
        },
        paint: { "text-color": "#3A2A18" },
      });

      // A single album: a pin with its name above it.
      instance.addLayer({
        id: "album-selected-ring",
        type: "circle",
        source: "album-selected",
        paint: {
          "circle-radius": 15,
          "circle-color": "rgba(10,132,255,0.18)",
          "circle-stroke-color": TINT,
          "circle-stroke-width": 2,
        },
      });
      instance.addLayer({
        id: "album-dots",
        type: "circle",
        source: "albums",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": PIN,
          "circle-radius": 7,
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2.5,
        },
      });
      instance.addLayer({
        id: "album-labels",
        type: "symbol",
        source: "albums",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "name"],
          "text-font": ALBUM_FONT,
          "text-size": 12,
          "text-anchor": "bottom",
          "text-offset": [0, -0.9],
          "text-max-width": 8,
        },
        paint: { "text-color": "#2A1F17", "text-halo-color": "rgba(255,255,255,0.92)", "text-halo-width": 1.6 },
      });

      // The place a search landed on: a small dot, with its name under it.
      instance.addLayer({
        id: "place-dot",
        type: "circle",
        source: "album-place",
        paint: {
          "circle-color": TINT,
          "circle-radius": 5.5,
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2,
        },
      });
      instance.addLayer({
        id: "place-label",
        type: "symbol",
        source: "album-place",
        layout: {
          "text-field": ["get", "name"],
          "text-font": PLACE_FONT,
          "text-size": 12,
          "text-anchor": "top",
          "text-offset": [0, 0.7],
          "text-max-width": 8,
        },
        paint: { "text-color": "#0B4E8F", "text-halo-color": "rgba(255,255,255,0.95)", "text-halo-width": 1.6 },
      });

      const source = instance.getSource("albums");

      // Tapping an area zooms into it and lists the albums that sit there.
      instance.on("click", "album-clusters", (event) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const id = feature.properties.cluster_id;
        source.getClusterExpansionZoom(id, (error, zoom) => {
          if (error) return;
          instance.easeTo({ center: feature.geometry.coordinates, zoom, duration: 450 });
        });
        source.getClusterLeaves(id, 200, 0, (error, leaves) => {
          if (error || !leaves?.length) return;
          latest.current.onCluster?.(leaves.map((leaf) => leaf.properties.id));
        });
      });

      const selectAlbum = (event) => {
        const feature = event.features?.[0];
        if (feature) latest.current.onSelect?.(feature.properties.id);
      };
      instance.on("click", "album-dots", selectAlbum);
      instance.on("click", "album-labels", selectAlbum);

      for (const layer of ["album-clusters", "album-dots", "album-labels"]) {
        instance.on("mouseenter", layer, () => {
          instance.getCanvas().style.cursor = "pointer";
        });
        instance.on("mouseleave", layer, () => {
          instance.getCanvas().style.cursor = "";
        });
      }

      const reportCenter = () => {
        const center = instance.getCenter();
        latest.current.onMoveEnd?.({ lat: center.lat, lng: center.lng });
      };
      instance.on("moveend", reportCenter);
      reportCenter();

      // A selection or a searched place set while the style was still loading.
      const current = latest.current;
      const album = (current.albums || []).find((a) => a.id === current.selectedId);
      instance.getSource("album-selected")?.setData(album ? onePoint(album.lat, album.lng) : EMPTY);
      instance
        .getSource("album-place")
        ?.setData(
          current.searchedPlace
            ? onePoint(current.searchedPlace.lat, current.searchedPlace.lng, { name: current.searchedPlace.name || "" })
            : EMPTY,
        );

      ready.current = true;
    });

    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(holder.current);
    return () => {
      observer.disconnect();
      ready.current = false;
      instance.remove();
      map.current = null;
    };
  }, []);

  // Album data or the year range changed: swap the source data, never the map.
  useEffect(() => {
    if (!ready.current) return;
    map.current?.getSource("albums")?.setData(albumFeatures(albums, yearRange));
  }, [albums, yearRange]);

  // The selected album gets its ring.
  useEffect(() => {
    if (!ready.current) return;
    const album = (albums || []).find((a) => a.id === selectedId);
    map.current?.getSource("album-selected")?.setData(album ? onePoint(album.lat, album.lng) : EMPTY);
  }, [albums, selectedId]);

  // The searched place, if any.
  useEffect(() => {
    if (!ready.current) return;
    map.current
      ?.getSource("album-place")
      ?.setData(searchedPlace ? onePoint(searchedPlace.lat, searchedPlace.lng, { name: searchedPlace.name || "" }) : EMPTY);
  }, [searchedPlace]);

  // Explicit moves (search, shortcuts, arriving from an album) fly there.
  useEffect(() => {
    if (!view || appliedView.current === view || !map.current) return;
    appliedView.current = view;
    map.current.flyTo({
      center: [view.lng, view.lat],
      zoom: view.zoom ?? map.current.getZoom(),
      duration: 900,
      essential: true,
    });
  }, [view]);

  return <div ref={holder} className="h-full w-full" />;
}