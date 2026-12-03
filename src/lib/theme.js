/**
 * Theme preference: light "summer day" is the default and the hero look.
 * "auto" (לפי השעה) turns to night only after sunset in Israel.
 */
export const THEME_KEY = "fa-theme";

/** No stored choice follows the device, like an iOS app before anyone picks a look. */
export const DEFAULT_THEME = "system";

export const THEME_OPTIONS = [
  { key: "system", label: "לפי המכשיר", hint: "כמו בהגדרות" },
  { key: "light", label: "בהיר", hint: "קיץ ביום" },
  { key: "dark", label: "כהה", hint: "ליל קיץ" },
  { key: "auto", label: "לפי השעה", hint: "לילה אחרי השקיעה" },
];

const RAD = Math.PI / 180;
const LAT = 31.4;
const LNG = 34.9;

/** Solar noon and the half-day arc for Israel, in UTC hours. */
function arc(date) {
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 0);
  const day = Math.floor((Date.UTC(year, date.getUTCMonth(), date.getUTCDate()) - start) / 86400000);
  const decl = -23.44 * Math.cos(RAD * ((360 / 365) * (day + 10)));
  const cosH =
    (Math.cos(90.833 * RAD) - Math.sin(LAT * RAD) * Math.sin(decl * RAD)) /
    (Math.cos(LAT * RAD) * Math.cos(decl * RAD));
  const half = Math.acos(Math.min(1, Math.max(-1, cosH))) / RAD / 15;
  return { noon: 12 - LNG / 15, half };
}

/** True between sunset and sunrise in Israel (UTC math, so DST needs no handling). */
export function isNightInIsrael(now = new Date()) {
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60;
  const { noon, half } = arc(now);
  return hours < noon - half || hours > noon + half;
}

/** The device's own appearance setting, for the "system" choice. */
export function prefersDark() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(preference) {
  if (preference === "dark") return "dark";
  if (preference === "system") return prefersDark() ? "dark" : "light";
  if (preference === "auto") return isNightInIsrael() ? "dark" : "light";
  return "light";
}

export function applyTheme(resolved) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

/** Runs before first paint, so a night-time visit never flashes the light theme. */
export const THEME_BOOT_SCRIPT = `(function(){try{
var p=localStorage.getItem("fa-theme")||"system",d=p==="dark";
if(p==="system"){d=!!(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches)}
else if(p==="auto"){var n=new Date(),u=n.getUTCHours()+n.getUTCMinutes()/60,y=n.getUTCFullYear(),
s=Date.UTC(y,0,0),day=Math.floor((Date.UTC(y,n.getUTCMonth(),n.getUTCDate())-s)/86400000),
R=Math.PI/180,dec=-23.44*Math.cos(R*(360/365)*(day+10)),
ch=(Math.cos(90.833*R)-Math.sin(31.4*R)*Math.sin(dec*R))/(Math.cos(31.4*R)*Math.cos(dec*R)),
H=Math.acos(Math.min(1,Math.max(-1,ch)))/R/15,noon=12-34.9/15;
d=u<noon-H||u>noon+H}
if(d)document.documentElement.classList.add("dark");
document.documentElement.style.colorScheme=d?"dark":"light"}catch(e){}})();`;