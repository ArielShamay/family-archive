import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";

// Called daily by the "Empty trash" workflow: removes photos deleted more than 30 days ago.
export const Route = createFileRoute("/api/purge-trash")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
        const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
        const sr = context.getBase44().asServiceRole;
        let removed = 0;
        for (let i = 0; i < 50; i++) {
          const res = await sr.entities.MediaItem.deleteMany({ deleted_at: { $lt: cutoff } });
          removed += res?.deleted ?? res?.count ?? 0;
          if (!res?.has_more) break;
        }
        return Response.json({ ok: true, removed, cutoff });
      },
    },
  },
});