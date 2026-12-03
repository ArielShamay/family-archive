import { useEffect, useRef } from "react";
import maplibregl from "@/lib/maplibre";
import { mapStyle } from "@/lib/mapStyle";

/**
 * One MapLibre instance for the life of a component.
 * Created once in an effect and removed on unmount, so React re-renders never rebuild the map.
 */
export default function useMapLibre({ center, zoom = 7, interactive = true, minZoom = 2, maxZoom = 17 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: mapStyle(),
      center: [center.lng, center.lat],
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
    mapRef.current = map;

    // MapLibre opens the credit on add; it must start as the ⓘ alone, in every width.
    const collapseCredit = () => {
      const credit = map.getContainer().querySelector(".maplibregl-ctrl-attrib.maplibregl-compact");
      credit?.classList.remove("maplibregl-compact-show");
    };
    map.on("load", collapseCredit);

    // A map that opens inside a sheet or a dialog is created while the panel is still
    // animating in, so its first size is wrong and its markers land in a corner. When the
    // opening animation ends, resize and re-apply the centre, which also moves the markers.
    const settle = () => {
      map.resize();
      map.jumpTo({ center: [center.lng, center.lat], zoom: map.getZoom() });
      collapseCredit();
    };
    const panel = containerRef.current.closest('[data-state="open"]');
    const onAnimationEnd = (event) => {
      if (event.target === panel) settle();
    };
    panel?.addEventListener("animationend", onAnimationEnd);
    const frame = requestAnimationFrame(settle);

    const observer = new ResizeObserver(() => map.resize());
    observer.observe(containerRef.current);
    return () => {
      cancelAnimationFrame(frame);
      panel?.removeEventListener("animationend", onAnimationEnd);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // The instance is created once; later prop changes are applied by the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { containerRef, mapRef };
}