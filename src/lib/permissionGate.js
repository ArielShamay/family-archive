// A short explanation before the system permission dialog: the store rules (and Apple's
// guidelines) expect the person to know why the app is about to ask for the camera or location.
const KEYS = { location: "archive:permission:location", camera: "archive:permission:camera" };

let listener = null;
let pending = null;

export function onPermissionRequest(fn) {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

/** Resolves true only after "המשך"; false when the person chose "לא עכשיו". */
export function requestPermission(kind) {
  if (typeof window === "undefined") return Promise.resolve(false);
  try {
    if (window.localStorage.getItem(KEYS[kind])) return Promise.resolve(true);
  } catch {
    /* private mode: ask every time */
  }
  return new Promise((resolve) => {
    pending = { kind, resolve };
    listener?.(pending);
  });
}

export function answerPermission(allowed) {
  const current = pending;
  pending = null;
  listener?.(null);
  if (!current) return;
  if (allowed) {
    try {
      window.localStorage.setItem(KEYS[current.kind], "1");
    } catch {
      /* the answer still counts for this session */
    }
  }
  current.resolve(allowed);
}