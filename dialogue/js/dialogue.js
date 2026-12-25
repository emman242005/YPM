// ==========================================================================
// CYPO GLOBAL DIALOGUE — /dialogue page logic
// ==========================================================================
// Uses the site-wide client from /js/supabase-config.js (supabaseClient)
const WORLD_URL = window.CYPO_WORLD_URL || "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";
const PORTAL_LOGIN = "/dialogue/join.html#login";

// The one country we know for certain. Everything else comes from the database.
const HOST_FALLBACK = [{ name: "Cameroon", iso_numeric: "120", status: "host" }];

let db = null;
try { db = supabaseClient; } catch (e) { console.warn("Supabase unavailable", e); }

const $ = (id) => document.getElementById(id);
const T = (k) => (window.CYPO_I18N ? window.CYPO_I18N.t(k) : k);
const LOC = () => (window.CYPO_I18N ? window.CYPO_I18N.locale : undefined);
const countryName = (n) => { const k = "country." + n, v = T(k); return v === k ? n : v; };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Nav ----------
$("year").textContent = new Date().getFullYear();
const navToggle = $("navToggle"), navLinks = $("navLinks");
navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", open);
});
navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => navLinks.classList.remove("open")));

// ---------- Countries + map ----------
async function loadCountries() {
  if (!db) return HOST_FALLBACK;
  const { data, error } = await db.from("dialogue_countries").select("name, iso_numeric, status").order("name");
  if (error || !data || !data.length) return HOST_FALLBACK;
  return data;
}

async function drawMap(countries) {
  const svg = $("worldMap"), tip = $("mapTip"), wrap = $("mapWrap");
  const W = 960, H = 470;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const byCode = new Map(countries.map((c) => [String(c.iso_numeric).padStart(3, "0"), c]));

  try {
    const world = await fetch(WORLD_URL).then((r) => r.json());
    const features = topojson.feature(world, world.objects.countries).features
      .filter((f) => f.properties.name !== "Antarctica");
    const projection = d3.geoNaturalEarth1().fitExtent([[10, 10], [W - 10, H - 10]], { type: "FeatureCollection", features });
    const path = d3.geoPath(projection);

    let html = "";
    let hostCentroid = null;
    for (const f of features) {
      const c = byCode.get(String(f.id).padStart(3, "0"));
      const cls = c ? (c.status === "host" ? "land host" : "land part") : "land";
      html += `<path class="${cls}" d="${path(f)}" ${c ? `data-country="${esc(c.name)}" data-host="${c.status === "host" ? 1 : 0}"` : ""}></path>`;
      if (c && c.status === "host") hostCentroid = path.centroid(f);
    }
    if (hostCentroid) {
      const [x, y] = hostCentroid;
      html += `<circle class="pulse" cx="${x}" cy="${y}" r="10"></circle><circle class="pin" cx="${x}" cy="${y}" r="4.5"></circle>`;
    }
    svg.innerHTML = html;
    $("mapLoading").remove();

    svg.addEventListener("mousemove", (e) => {
      const ds = e.target.dataset || {};
      if (!ds.country) { tip.hidden = true; return; }
      const name = countryName(ds.country) + (ds.host === "1" ? " · " + T("map.host") : "");
      const box = wrap.getBoundingClientRect();
      tip.textContent = name;
      tip.style.left = e.clientX - box.left + "px";
      tip.style.top = e.clientY - box.top + "px";
      tip.hidden = false;
    });
    svg.addEventListener("mouseleave", () => (tip.hidden = true));
  } catch (err) {
    console.error(err);
    $("mapLoading").textContent = T("map.error");
  }
}

function renderCountryList(countries) {
  $("statCountries").textContent = countries.length;
  $("statLabel").textContent = T(countries.length === 1 ? "map.count.one" : "map.count.many");
  const sorted = [...countries].sort((a, b) => (a.status === "host" ? -1 : b.status === "host" ? 1 : a.name.localeCompare(b.name)));
  $("countryList").innerHTML =
    sorted.map((c) => `<li class="${c.status === "host" ? "host" : ""}">${esc(countryName(c.name))}${c.status === "host" ? " · " + T("map.hostTag") : ""}</li>`).join("") +
    `<li class="invite"><a href="#join">${T("map.bring")}</a></li>`;
}

// ---------- Upcoming dialogues ----------
let EVENTS = [];
let COUNTRIES = [];

async function fetchEvents() {
  if (!db) return [];
  const { data, error } = await db.from("dialogue_events")
    .select("id, title, description, pillar, starts_at, duration_min")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at").limit(6);
  return !error && data ? data : [];
}

function renderEvents() {
  const list = $("eventList");
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const tzEl = $("tzLabel");
  if (tzEl) tzEl.textContent = `${T("ev.tz")} (${tz.replace(/_/g, " ")})`;

  if (!EVENTS.length) {
    list.innerHTML = `<p class="event-empty">${T("ev.empty")}</p>`;
    return;
  }
  const local = (d, o) => new Intl.DateTimeFormat(LOC(), o).format(d);
  const wat = (d) => new Intl.DateTimeFormat(LOC(), { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(d);

  list.innerHTML = EVENTS.map((ev) => {
    const d = new Date(ev.starts_at);
    return `
      <article class="event">
        <div class="event-date"><small>${local(d, { month: "short" })}</small><b>${local(d, { day: "numeric" })}</b></div>
        <div>
          ${ev.pillar ? `<span class="event-tag">${T("pillar." + ev.pillar)}</span>` : ""}
          <h3>${esc(ev.title)}</h3>
          <p class="event-meta">${local(d, { weekday: "long", hour: "2-digit", minute: "2-digit" })} ${T("ev.yourtime")} · ${wat(d)} ${T("ev.camtime")}${ev.duration_min ? ` · ${ev.duration_min} ${T("ev.min")}` : ""}</p>
          ${ev.description ? `<p class="event-meta">${esc(ev.description)}</p>` : ""}
        </div>
        <a class="btn btn-navy" href="${PORTAL_LOGIN}">${T("ev.login")}</a>
      </article>`;
  }).join("");
}

// ---------- Featured next dialogue (top of the page) ----------
let FEATURED = null;

async function fetchFeatured() {
  if (!db) return null;
  const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString();   // include one that may be running now
  const { data, error } = await db.from("dialogue_events")
    .select("id, title, description, starts_at, duration_min")
    .gte("starts_at", since).order("starts_at").limit(5);
  if (error || !data) return null;
  const now = Date.now();
  return data.find((e) => new Date(e.starts_at).getTime() + (e.duration_min || 60) * 60000 > now) || null;
}

function renderFeatured() {
  const sec = $("featured");
  if (!FEATURED) { sec.hidden = true; return; }
  const ev = FEATURED, start = new Date(ev.starts_at), dur = ev.duration_min || 60;
  const end = start.getTime() + dur * 60000, opens = start.getTime() - 15 * 60000, now = Date.now();
  if (now >= end) { sec.hidden = true; return; }

  const h12 = (o) => (o.hour && /^en/.test(LOC() || "en") ? { ...o, hour12: true } : o);   // English: 3:00 PM like the announcements
  const camT = (o) => new Intl.DateTimeFormat(LOC(), h12({ ...o, timeZone: "Africa/Douala" })).format(start);
  const locT = (o) => new Intl.DateTimeFormat(LOC(), h12(o)).format(start);
  const sameZone = camT({ hour: "2-digit", minute: "2-digit", day: "numeric" }) === locT({ hour: "2-digit", minute: "2-digit", day: "numeric" });

  $("featTitle").textContent = ev.title;
  const theme = $("featTheme");
  if (ev.description) { theme.hidden = false; theme.textContent = `${T("feat.theme")}: ${ev.description}`; } else theme.hidden = true;
  $("featDate").textContent = camT({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("featTime").innerHTML = `${esc(camT({ hour: "numeric", minute: "2-digit" }))} ${esc(T("ev.camtime"))}` +
    (sameZone ? "" : `<small>${esc(locT({ weekday: "short", hour: "numeric", minute: "2-digit" }))} ${esc(T("ev.yourtime"))}</small>`);
  $("featDur").textContent = `${dur} ${T("feat.minutes")}`;

  const live = now >= opens;
  sec.querySelector(".feat-card").classList.toggle("is-live", live);
  $("featBadge").textContent = T(live ? "feat.live" : "feat.badge");
  $("featCount").hidden = live;
  if (!live) {
    const left = Math.max(0, start.getTime() - now);
    $("cdD").textContent = Math.floor(left / 86400000);
    $("cdH").textContent = Math.floor((left % 86400000) / 3600000);
    $("cdM").textContent = Math.floor((left % 3600000) / 60000);
  }
  sec.hidden = false;
}

async function featuredLoginState() {
  try {
    const { data } = await db.auth.getSession();
    const inn = !!(data && data.session);
    $("featIn").hidden = !inn; $("featOut").hidden = inn;
  } catch (e) { /* stay on the logged-out buttons */ }
}

// ---------- Hero video: sound button, respect "reduce motion" ----------
(function () {
  const v = $("heroVideo"), btn = $("videoSound");
  if (!v || !btn) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) {
    v.removeAttribute("autoplay"); v.pause(); v.controls = true;   // let them press play themselves
  }
  btn.addEventListener("click", () => {
    const on = v.muted;              // currently muted -> turn sound on
    v.muted = !on;
    if (on) { v.volume = 1; v.play().catch(() => {}); }
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
  });
})();

// ---------- Live count of registered children (total only, no personal data) ----------
let CHILDREN = null;
function renderChildren() {
  const box = $("liveCount");
  if (!box || CHILDREN === null) return;
  $("lcNum").textContent = new Intl.NumberFormat(LOC()).format(CHILDREN);
  $("lcLabel").textContent = T(CHILDREN === 1 ? "count.one" : "count.many");
  box.hidden = false;
}
async function loadChildren() {
  if (!db) return;
  const { data, error } = await db.rpc("get_dialogue_children_count");
  if (error || typeof data !== "number") return;   // keep it hidden if the count can't be read
  CHILDREN = data;
  renderChildren();
}

// ---------- Boot ----------
(async () => {
  COUNTRIES = await loadCountries();
  renderCountryList(COUNTRIES);
  drawMap(COUNTRIES);
  EVENTS = await fetchEvents();
  renderEvents();
  FEATURED = await fetchFeatured();
  renderFeatured();
  if (db) featuredLoginState();
  setInterval(renderFeatured, 30000);   // keep the countdown and "Happening now" up to date
  loadChildren();
  setInterval(loadChildren, 60000);     // the counter refreshes every minute
})();

// Re-draw text made by this script when the language changes
function setFeedbackLabel() { const fb = $("feedbackLink"); if (fb) fb.setAttribute("aria-label", T("fb.aria")); }
setFeedbackLabel();

document.addEventListener("cypo:lang", () => {
  setFeedbackLabel();
  if (COUNTRIES.length) renderCountryList(COUNTRIES);
  renderEvents();
  renderFeatured();
  renderChildren();
});
