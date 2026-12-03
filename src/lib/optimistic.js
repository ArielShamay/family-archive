import { toast } from "sonner";

// "Update now, undo on failure, refresh after": the screen never waits for the server, and a
// refused write puts the exact previous data back and says so.

export function snapshot(queryClient, prefixes) {
  return prefixes.map((queryKey) => [queryKey, queryClient.getQueriesData({ queryKey })]);
}

export function rollback(queryClient, snapshots) {
  for (const [, entries] of snapshots) {
    for (const [key, data] of entries) queryClient.setQueryData(key, data);
  }
}

// A cached value is a plain list, a single record, or a list nested under `items` / `persons`.
const inShape = (old, fn) => {
  if (Array.isArray(old)) return fn(old);
  if (old && Array.isArray(old.items)) return { ...old, items: fn(old.items) };
  if (old && Array.isArray(old.persons)) return { ...old, persons: fn(old.persons) };
  return old;
};

const patchOne = (old, id, patch) =>
  old && !Array.isArray(old) && old.id === id && !Array.isArray(old.items) && !Array.isArray(old.persons)
    ? { ...old, ...patch }
    : inShape(old, (list) => list.map((item) => (item?.id === id ? { ...item, ...patch } : item)));

const addOne = (old, record) =>
  inShape(old, (list) => [record, ...list.filter((item) => item?.id !== record.id)]);

const removeOne = (old, id) => inShape(old, (list) => list.filter((item) => item?.id !== id));

const applyAll = (queryClient, prefixes, fn) => {
  for (const prefix of prefixes) queryClient.setQueriesData({ queryKey: prefix }, fn);
};

export const optimistic = {
  add: (queryClient, prefixes, record) => applyAll(queryClient, prefixes, (old) => addOne(old, record)),
  patch: (queryClient, prefixes, id, patch) => applyAll(queryClient, prefixes, (old) => patchOne(old, id, patch)),
  remove: (queryClient, prefixes, id) => applyAll(queryClient, prefixes, (old) => removeOne(old, id)),
};

/** Runs a write optimistically: `apply` changes the cache now, `run` talks to the server. */
export async function optimistically(queryClient, prefixes, apply, run, failMessage) {
  const before = snapshot(queryClient, prefixes);
  apply();
  try {
    return await run();
  } catch (error) {
    rollback(queryClient, before);
    toast.error(failMessage);
    throw error;
  } finally {
    for (const prefix of prefixes) queryClient.invalidateQueries({ queryKey: prefix });
  }
}