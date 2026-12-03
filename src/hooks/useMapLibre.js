import { useEffect, useRef, useState } from "react";
import maplibregl from "@/lib/maplibre";
import { mapStyle } from "@/lib/mapStyle";

/**
 * One MapLibre instance for the life of a component.
 * Created once in an effect and removed on unmount, so React re-renders never rebuild the map.
 *
 * A map that opens inside a sheet or a dialog is mounted while its panel is still animating
 * in, so its container can still be 0×0: the map is therefore created only once the container
 * really has a width and a height, with the chosen point as its centre. The observer stays
 * alive, so every later size change resizes the map and re-centres it on that point.
 */
export default function useMapLibre({ center, zoom = 7, interactive = true, minZoom = 2, maxZoom = 17 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  // The point the map must be centred on, always the latest one the caller passed.
  const point = useRef(center);
  point.current = center;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return undefined;
    let map = null;

    // MapLibre opens the credit on add; it must start as the ⓘ alone, in every width.
    const collapseCredit = () => {
      map
        ?.getContainer()
        .querySelector(".maplibregl-ctrl-attrib.maplibregl-compact")
        ?.classList.remove("maplibregl-compact-show");
    };

    const create = () => {
      if (map || host.clientWidth <= 0 || host.clientHeight <= 0) return;
      map = new maplibregl.Map({
        container: host,
        style: mapStyle(),
        center: [point.current.lng, point.current.lat],
        zoom,
        minZoom,
        maxZoom,
        attributionControl: { compact: true },
        interactive,
        // The map stays flat and north-up: no pitch, no rotation, no two-finger twist.
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.on("load", collapseCredit);
      mapRef.current = map;
      setReady(true);
    };

    const observer = new ResizeObserver(() => {
      if (!map) {
        create();
        return;
      }
      if (host.clientWidth <= 0 || host.clientHeight <= 0) return;
      map.resize();
      // The centre is re-applied after every resize, which also repositions the markers.
      map.jumpTo({ center: [point.current.lng, point.current.lat] });
      collapseCredit();
    });
    observer.observe(host);
    create();

    return () => {
      observer.disconnect();
      map?.remove();
      map = null;
      mapRef.current = null;
      setReady(false);
    };
    // The instance is created once; later prop changes are applied by the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { containerRef, mapRef, ready };
}