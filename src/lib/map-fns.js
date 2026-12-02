import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { createMapTileSession } from "@/lib/map-tiles.server";

export const getMapTileSession = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(() => createMapTileSession());

export const countMapLocations = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator(z.object({ range: z.tuple([z.number().int().min(1800).max(2200), z.number().int().min(1800).max(2200)]).nullable() }))
  .handler(({ data, context }) => {
    const query = { location_inherited: { $ne: true }, lat: { $gte: -90, $lte: 90 }, lng: { $gte: -180, $lte: 180 } };
    if (data.range) {
      const from = `${data.range[0]}-01-01`;
      const to = `${data.range[1]}-12-31`;
      query.$or = [
        { date_start: { $in: [null, ""] } },
        { date_start: { $lte: to }, date_end: { $gte: from } },
        { date_start: { $gte: from, $lte: to }, date_end: { $in: [null, ""] } },
      ];
    }
    return context.getBase44().entities.Album.count(query);
  });