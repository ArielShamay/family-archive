import { createFileRoute } from "@tanstack/react-router";

// Temporary diagnostic route: what does Photon answer to this server?
export const Route = createFileRoute("/api/_photon-probe")({
  server: {
    handlers: {
      GET: async () => {
        const target =
          "https://photon.komoot.io/api/?q=%D7%97%D7%99%D7%A4%D7%94&limit=3&lat=32&lon=35&layer=city&layer=locality";
        const started = Date.now();
        try {
          const res = await fetch(target, {
            headers: { Accept: "application/json", "User-Agent": "family-archive/1.0 (contact: app owner)" },
            signal: AbortSignal.timeout(8000),
          });
          const body = await res.text();
          return Response.json({ status: res.status, ms: Date.now() - started, body: body.slice(0, 400) });
        } catch (error) {
          return Response.json({ error: String(error?.message || error), name: error?.name, ms: Date.now() - started });
        }
      },
    },
  },
});