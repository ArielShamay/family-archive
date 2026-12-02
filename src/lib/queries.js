import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { getAlbumPhotos, listFamily } from "@/lib/server-fns";

const SORTS = { activity: "-last_activity_at", name: "name", date: "date_start" };

export const useTopAlbums = (sort) =>
  useQuery({
    queryKey: ["albums", "top", sort],
    queryFn: () => base44.entities.Album.filter({ parent_album_id: null }, { sort: SORTS[sort], limit: 300 }).then((p) => p.items),
  });

export const useAllAlbums = () =>
  useQuery({
    queryKey: ["albums", "all"],
    queryFn: () => base44.entities.Album.list({ sort: "name", limit: 500 }).then((p) => p.items),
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
    queryFn: () => base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 3600 }).then((r) => r.signed_url),
    enabled: !!uri,
    staleTime: 50 * 60 * 1000,
  }).data;

export const canContribute = (u) => u?.role === "admin" || u?.family_role === "contributor";
export const canEdit = (u, rec) => u?.role === "admin" || (!!rec && rec.created_by_id === u?.id);