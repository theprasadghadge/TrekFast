/*
 * Central API configuration for the TrekFast frontend.
 * By default the API is assumed to be on the same origin (the Express server
 * serves the Client folder). For local file:// previews it falls back to
 * http://localhost:3000.
 *
 * Override priority:
 *   1. localStorage "trekfast_api_base"
 *   2. <meta name="trekfast-api-base" content="https://api.example.com">
 *   3. window.TREKFAST_API_BASE (set before this file loads)
 *   4. smart default (see above)
 */
(function () {
  var host = window.location.hostname;
  var isLocal =
    window.location.protocol === "file:" ||
    host === "" ||
    host === "localhost" ||
    host === "127.0.0.1";

  var saved = null;
  try {
    saved = window.localStorage.getItem("trekfast_api_base");
  } catch (e) {
    saved = null;
  }

  var meta = document.querySelector('meta[name="trekfast-api-base"]');
  var configured = saved || (meta && meta.content) || window.TREKFAST_API_BASE;
  var isVercel = /(^|\.)vercel\.app$/i.test(host);
  var defaultBase = isLocal
    ? "http://localhost:3000"
    : isVercel
      ? "https://trekfast.onrender.com"
      : window.location.origin;
  var base = configured || defaultBase;

  window.API_BASE = String(base).replace(/\/+$/, "");
})();
