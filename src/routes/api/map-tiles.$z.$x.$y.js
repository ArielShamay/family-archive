import { createFileRoute } from "@tanstack/react-router";
import { serveMapTile } from "@/lib/map-tiles.server";

export const Route = createFileRoute("/api/map-tiles/$z/$x/$y")({
  server: { handlers: { GET: ({ request, params }) => serveMapTile(request, params) } },
});