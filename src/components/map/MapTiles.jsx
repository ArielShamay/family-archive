import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TileLayer } from "react-leaflet";
import { getMapTileSession } from "@/lib/map-fns";
import { OSM_ATTRIBUTION } from "@/lib/mapConfig";
import MapTileNotice from "@/components/map/MapTileNotice";

const EMPTY_TILE = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/%3E';

export default function MapTiles() {
  const layer = useRef(null);
  const counts = useRef({ loaded: 0, errors: 0 });
  const [failed, setFailed] = useState(false);
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["map", "tile-session"], queryFn: () => getMapTileSession(),
    staleTime: 50 * 60 * 1000, refetchInterval: 50 * 60 * 1000, retry: false,
  });
  const events = useMemo(() => ({
    loading: () => { counts.current = { loaded: 0, errors: 0 }; },
    tileerror: () => { counts.current.errors += 1; },
    tileload: (event) => { if (event.tile.getAttribute("src") !== EMPTY_TILE) counts.current.loaded += 1; },
    load: () => setFailed(counts.current.errors > 0 && counts.current.loaded === 0),
  }), []);
  const retry = async () => { setFailed(false); await refetch(); layer.current?.redraw(); };
  const state = isPending ? "loading" : error || failed ? "error" : !data?.configured ? "unconfigured" : null;
  return <>
    {data?.configured && <TileLayer ref={layer} url={data.url} attribution={OSM_ATTRIBUTION}
      minZoom={2} maxNativeZoom={17} maxZoom={17} keepBuffer={2}
      updateWhenZooming={false} updateWhenIdle={false} detectRetina={false}
      errorTileUrl={EMPTY_TILE} eventHandlers={events} />}
    <MapTileNotice state={state} onRetry={retry} />
  </>;
}