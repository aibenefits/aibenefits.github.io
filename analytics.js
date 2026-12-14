/* Cookieless page-view counts (Cloudflare Web Analytics), public site only.
   Loads nothing on the dev site or local copies. */
(function () {
  var LIVE_HOSTS = ["aibenefits.github.io", "aibenefits.stanford.edu"];
  if (LIVE_HOSTS.indexOf(window.location.hostname) === -1) return;
  var s = document.createElement("script");
  s.defer = true;
  s.src = "https://static.cloudflareinsights.com/beacon.min.js";
  s.setAttribute("data-cf-beacon", '{"token": "b7f8d866b3a04c84bdbea721dc6e7556"}');
  document.head.appendChild(s);
})();
