import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Camera, ImagePlus, MapPin, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { addFiles } from "@/lib/uploadQueue";
import { requestPermission } from "@/lib/permissionGate";
import { reversePlaceClient } from "@/lib/photon";
import { ACCURACY_WARNING_METERS, coordinatesLabel, formatAccuracy, metersBetween } from "@/lib/geolocation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const MiniMap = lazy(() => import("@/components/places/MiniMap"));

/**
 * "צלם כאן": the place is already known (a device fix, or a point picked on the map), and the
 * photo is uploaded into an album that gets that place.
 */
export default function CaptureHereSheet({ open, onOpenChange, point, initialAlbumId, onPickOnMap, onNewAlbum, onUploaded }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const [at, setAt] = useState({ lat: null, lng: null });
  const [place, setPlace] = useState(null);
  const [albumId, setAlbumId] = useState("");

  const { data: albums = [] } = useQuery({
    queryKey: ["albums", "capture"],
    queryFn: async () => (await base44.entities.Album.filter({}, { sort: "-last_activity_at", limit: 200 })).items,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (!open) return;
    setAt({ lat: point?.lat ?? null, lng: point?.lng ?? null });
    setPlace(point?.placeName || null);
  }, [open, point]);

  // The nearest album within a kilometre is offered first; any album can be chosen instead.
  const nearest = useMemo(() => {
    if (at.lat == null) return null;
    const ranked = albums
      .filter((album) => album.lat != null && album.lng != null)
      .map((album) => ({ album, meters: metersBetween(at, { lat: album.lat, lng: album.lng }) }))
      .sort((a, b) => a.meters - b.meters);
    return ranked[0] && ranked[0].meters <= 1000 ? ranked[0] : null;
  }, [albums, at]);

  useEffect(() => {
    if (!open) return;
    setAlbumId((current) => {
      const preferred = initialAlbumId || nearest?.album.id || albums[0]?.id || "";
      if (!current) return preferred;
      if (albums.length && !albums.some((album) => album.id === current)) return preferred;
      return current;
    });
  }, [open, initialAlbumId, nearest?.album.id, albums]);

  // A name for the point, from Photon in this browser.
  useEffect(() => {
    if (!open || at.lat == null || place) return undefined;
    let live = true;
    const timer = setTimeout(async () => {
      const found = await reversePlaceClient(at.lat, at.lng).catch(() => null);
      if (live) setPlace(found?.label || found?.name || null);
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, at, place]);

  const onFiles = (event) => {
    const files = event.target.files;
    if (files?.length && albumId && at.lat != null) {
      addFiles(files, {
        albumId,
        privateOnly: false,
        geo: { lat: at.lat, lng: at.lng, accuracy: point?.accuracy ?? null, placeName: place },
      });
      onUploaded?.({ lat: at.lat, lng: at.lng });
      onOpenChange(false);
    }
    event.target.value = "";
  };

  const accuracy = point?.accuracy;
  const poor = Number.isFinite(accuracy) && accuracy > ACCURACY_WARNING_METERS;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-lg sm:mx-auto sm:max-w-lg" dir="rtl">
        <SheetHeader className="text-right">
          <SheetTitle className="font-heading text-[22px]">צלם כאן</SheetTitle>
          <SheetDescription>התמונה תישמר עם המקום הזה, ואפשר לגרור את הסיכה כדי לדייק.</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold">
              <MapPin className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate">{place || (at.lat != null ? coordinatesLabel(at.lat, at.lng) : "…")}</span>
            </p>
            <span className="shrink-0 text-[13px] text-muted-foreground">{formatAccuracy(accuracy)}</span>
          </div>
          {poor && (
            <p className="rounded-md bg-secondary px-3 py-2 text-[13px] text-muted-foreground">
              הדיוק נמוך ({Math.round(accuracy)} מ'). אפשר לגרור את הסיכה למקום המדויק.
            </p>
          )}
          <ClientOnly fallback={<div className="h-44 rounded-xl bg-secondary" />}>
            <Suspense fallback={<div className="h-44 animate-pulse rounded-xl bg-secondary" />}>
              <MiniMap
                lat={at.lat}
                lng={at.lng}
                className="h-44"
                onPick={(lat, lng) => {
                  setAt({ lat, lng });
                  setPlace(null);
                }}
              />
            </Suspense>
          </ClientOnly>
          <div className="space-y-2">
            <p className="text-sm font-medium">לאיזה אלבום?</p>
            <Select value={albumId} onValueChange={setAlbumId} dir="rtl">
              <SelectTrigger className="h-12 text-[16px]">
                <SelectValue placeholder="בחירת אלבום" />
              </SelectTrigger>
              <SelectContent>
                {albums.map((album) => (
                  <SelectItem key={album.id} value={album.id}>
                    {album.name}
                    {nearest?.album.id === album.id ? " · הכי קרוב" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={() => onNewAlbum?.({ lat: at.lat, lng: at.lng, place_name: place || "" })}
              className="flex h-11 items-center gap-1.5 text-[15px] font-medium text-primary"
            >
              <Plus className="h-4 w-4" />
              אלבום חדש כאן
            </button>
          </div>
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFiles} />
          <input ref={gallery} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
          <div className="flex flex-col gap-2">
            <Button onClick={async () => { if (await requestPermission("camera")) camera.current?.click(); }} disabled={!albumId} className="h-12 rounded-md text-[17px] [&_svg]:size-5">
              <Camera />
              צלם עכשיו
            </Button>
            <Button variant="secondary" onClick={() => gallery.current?.click()} disabled={!albumId} className="h-12 rounded-md text-[17px] [&_svg]:size-5">
              <ImagePlus />
              בחר מהגלריה
            </Button>
          </div>
          {onPickOnMap && (
            <Button variant="ghost" onClick={onPickOnMap} className="h-11 w-full text-[15px]">
              בחר מיקום במפה במקום
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}