// One place for the browser's location API: a single fix, never a continuous watch.
export const ACCURACY_WARNING_METERS = 500;

export const hasGeolocation = () => typeof navigator !== "undefined" && !!navigator.geolocation;

/** One reading of where the person is. Only ever called from a click. */
export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!hasGeolocation()) {
      reject(Object.assign(new Error("הדפדפן הזה לא מאפשר איתור מיקום"), { code: 0 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        }),
      (error) => reject(Object.assign(new Error(error?.message || "location failed"), { code: error?.code ?? 3 })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

export const metersBetween = (a, b) => {
  if (!a || !b) return Infinity;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const formatAccuracy = (meters) =>
  Number.isFinite(meters) ? `דיוק ±${Math.round(meters)} מ'` : "דיוק לא ידוע";

export const coordinatesLabel = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : "";