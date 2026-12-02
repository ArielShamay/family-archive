import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";

export default function MapViewport({ view }) {
  const map = useMap();
  const applied = useRef(null);
  useEffect(() => {
    const container = map.getContainer();
    let frame;
    let width = 0;
    let height = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h || (w === width && h === height)) return;
        width = w;
        height = h;
        map.invalidateSize({ animate: false, pan: false });
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [map]);
  useEffect(() => {
    if (!view || applied.current === view) return;
    applied.current = view;
    map.stop();
    map.invalidateSize({ animate: false, pan: false });
    // Explicit searches and shortcuts settle immediately. Dragging remains native Leaflet.
    map.setView([view.lat, view.lng], view.zoom ?? map.getZoom(), { animate: false });
  }, [map, view]);
  return null;
}