/**
 * The preview runs on a Vite dev server that restarts whenever the app's code changes. A page
 * loaded before that restart still asks for the old module URL (the `?t=…` on the entry), the
 * server no longer serves it, and the browser reports "Failed to fetch dynamically imported
 * module" — the app never mounts and the screen stays empty until a manual reload.
 *
 * This runs in the document head, before the module graph, so it catches that failure and
 * reloads once. The timestamp guard keeps a genuinely broken module from reloading in a loop.
 * Published builds have no such URLs, so this is a no-op there.
 */
export const STALE_MODULE_SCRIPT = `(function(){try{
var KEY="fa-stale-reload", GUARD=15000;
function stale(text){return typeof text==="string"&&text.indexOf("Failed to fetch dynamically imported module")>-1;}
function recover(){
  try{
    var last=Number(sessionStorage.getItem(KEY)||0);
    if(Date.now()-last<GUARD) return;
    sessionStorage.setItem(KEY,String(Date.now()));
  }catch(e){}
  location.reload();
}
window.addEventListener("error",function(e){ if(e&&stale(e.message)) recover(); },true);
window.addEventListener("unhandledrejection",function(e){
  var r=e&&e.reason, m=r&&(r.message||String(r));
  if(stale(m)) recover();
});
}catch(e){}})();`;