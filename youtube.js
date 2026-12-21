// YouTube-video's herkennen aan de URL. Gedeeld door background.js (importScripts) en summary.js.
// Alleen exacte hostnamen, nooit includes("youtube"): youtube.example.com is geen YouTube.
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);

// Geeft het video-id (11 tekens) terug, of "" als de URL geen YouTube-video is.
// Herkent: /watch?v=<id>, /shorts/<id>, /live/<id> op de hosts hierboven, en youtu.be/<id>.
function youTubeVideoId(u) {
  let x;
  try { x = new URL(u); } catch { return ""; }
  if (x.protocol !== "https:" && x.protocol !== "http:") return "";
  const host = x.hostname.toLowerCase();
  let id = "";
  if (host === "youtu.be") {
    id = x.pathname.split("/")[1] || "";
  } else if (YT_HOSTS.has(host)) {
    if (/^\/watch\/?$/.test(x.pathname)) id = x.searchParams.get("v") || "";
    else id = (x.pathname.match(/^\/(?:shorts|live)\/([^/]+)/) || [])[1] || "";
  }
  // Het id komt later in een link terecht: alleen de vaste vorm accepteren
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
}

function isYouTubeVideo(u) { return !!youTubeVideoId(u); }
