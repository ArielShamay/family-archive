import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { getAlbumMeta, getAlbumPhotos, listFamily, unreadNotifications } from "@/lib/server-fns";

const SORTS = { activity: "-last_activity_at", name: "name", date: "date_start" };

export const useTopAlbums = (sort) =>
  useQuery({
    queryKey: ["albums", "top", sort],
    queryFn: () => base44.entities.Album.filter({ parent_album_id: null }, { sort: SORTS[sort], limit: 300 }).then((p) => p.items),
    staleTime: 2 * 60 * 1000,
  });

export const useAllAlbums = () =>
  useQuery({
    queryKey: ["albums", "all"],
    queryFn: () => base44.entities.Album.list({ sort: "name", limit: 500 }).then((p) => p.items),
    staleTime: 2 * 60 * 1000,
  });

export const useAlbum = (id) =>
  useQuery({ queryKey: ["albums", "one", id], queryFn: () => base44.entities.Album.get(id), enabled: !!id });

export const useSubAlbums = (id) =>
  useQuery({
    queryKey: ["albums", "subs", id],
    queryFn: () => base44.entities.Album.filter({ parent_album_id: id }, { sort: "date_start", limit: 200 }).then((p) => p.items),
    enabled: !!id,
  });

export const useAlbumPhotos = (id, limit = 6) =>
  useQuery({
    queryKey: ["map", "photos", id, limit],
    queryFn: () => getAlbumPhotos({ data: { albumId: id, limit } }),
    enabled: !!id,
  });

export const useFamily = () => useQuery({ queryKey: ["family"], queryFn: () => listFamily(), staleTime: 50 * 60 * 1000 });

export const useAvatarUrl = (uri) =>
  useQuery({
    queryKey: ["avatar", uri],
    queryFn: () => base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 }).then((r) => r.signed_url),
    enabled: !!uri,
    staleTime: 50 * 60 * 1000,
  }).data;

// Per-viewer counts and covers: never the global number, never a cover the viewer cannot open.
export const useAlbumMeta = (albumIds = []) => {
  const key = albumIds.join(",");
  return useQuery({
    queryKey: ["albums", "meta", key],
    queryFn: async () => {
      const chunks = [];
      for (let i = 0; i < albumIds.length; i += 60) chunks.push(albumIds.slice(i, i + 60));
      const parts = await Promise.all(chunks.map((ids) => getAlbumMeta({ data: { albumIds: ids } }).then((r) => r.meta)));
      return Object.assign({}, ...parts);
    },
    enabled: albumIds.length > 0,
    staleTime: 60 * 1000,
  }).data;
};

export const useCircles = () =>
  useQuery({
    queryKey: ["circles"],
    queryFn: () => base44.entities.Circle.list({ sort: "name", limit: 100 }).then((p) => p.items),
    staleTime: 5 * 60 * 1000,
  });

export const useUnreadNotifications = () =>
  useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: () => unreadNotifications().then((r) => r.count),
    staleTime: 60 * 1000,
  }).data || 0;

export const canContribute = (u) => u?.role === "admin" || u?.family_role === "contributor";
// A record is mine when I uploaded it (uploader_id, written by the server) or created it.
export const canEdit = (u, rec) => u?.role === "admin" || (!!rec && (rec.uploader_id || rec.created_by_id) === u?.id);