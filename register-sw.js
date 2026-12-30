/* Registers the offline-fallback service worker (sw.js). Root-relative path and scope so it
   controls every page regardless of nesting depth (/services/*.html, /blog/*.html, ...). */
(() => {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js");
  });
})();
