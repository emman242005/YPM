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
      html += `<path class="${cls}" d="${path(f)}" ${c ? `data-name="${esc(c.name)}${c.status === "host" ? " · Host country" : ""}"` : ""}></path>`;
      if (c && c.status === "host") hostCentroid = path.centroid(f);
    }
    if (hostCentroid) {
      const [x, y] = hostCentroid;
      html += `<circle class="pulse" cx="${x}" cy="${y}" r="10"></circle><circle class="pin" cx="${x}" cy="${y}" r="4.5"></circle>`;
    }
    svg.innerHTML = html;
    $("mapLoading").remove();

    svg.addEventListener("mousemove", (e) => {
      const name = e.target.dataset && e.target.dataset.name;
      if (!name) { tip.hidden = true; return; }
      const box = wrap.getBoundingClientRect();
      tip.textContent = name;
      tip.style.left = e.clientX - box.left + "px";
      tip.style.top = e.clientY - box.top + "px";
      tip.hidden = false;
    });
    svg.addEventListener("mouseleave", () => (tip.hidden = true));
  } catch (err) {
    console.error(err);
    $("mapLoading").textContent = "The map could not load. Participating countries are listed below.";
  }
}

function renderCountryList(countries) {
  $("statCountries").textContent = countries.length;
  $("statLabel").textContent = countries.length === 1 ? "country taking part" : "countries taking part";
  const sorted = [...countries].sort((a, b) => (a.status === "host" ? -1 : b.status === "host" ? 1 : a.name.localeCompare(b.name)));
  $("countryList").innerHTML =
    sorted.map((c) => `<li class="${c.status === "host" ? "host" : ""}">${esc(c.name)}${c.status === "host" ? " · Host" : ""}</li>`).join("") +
    `<li class="invite"><a href="#join">+ Bring your country</a></li>`;
}

// ---------- Upcoming dialogues ----------
const PILLARS = { "peace": "Peace", "conflict-resolution": "Conflict Resolution", "emotional-regulation": "Emotional Regulation" };

async function loadEvents() {
  const list = $("eventList");
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  $("tzLabel").textContent = `your local time (${tz.replace(/_/g, " ")})`;

  let events = [];
  if (db) {
    const { data, error } = await db.from("dialogue_events")
      .select("id, title, description, pillar, starts_at, duration_min")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at").limit(6);
    if (!error && data) events = data;
  }

  if (!events.length) {
    list.innerHTML = `<p class="event-empty">No live dialogues are scheduled yet. <a href="#join">Create a free account</a> and it will appear on your dialogue page as soon as it is announced.</p>`;
    return;
  }

  const local = (d, o) => new Intl.DateTimeFormat(undefined, o).format(d);
  const wat = (d) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(d);

  list.innerHTML = events.map((ev) => {
    const d = new Date(ev.starts_at);
    return `
      <article class="event">
        <div class="event-date"><small>${local(d, { month: "short" })}</small><b>${local(d, { day: "numeric" })}</b></div>
        <div>
          ${ev.pillar ? `<span class="event-tag">${PILLARS[ev.pillar] || ""}</span>` : ""}
          <h3>${esc(ev.title)}</h3>
          <p class="event-meta">${local(d, { weekday: "long", hour: "2-digit", minute: "2-digit" })} your time · ${wat(d)} Cameroon time${ev.duration_min ? ` · ${ev.duration_min} min` : ""}</p>
          ${ev.description ? `<p class="event-meta">${esc(ev.description)}</p>` : ""}
        </div>
        <a class="btn btn-navy" href="${PORTAL_LOGIN}">Log in to join</a>
      </article>`;
  }).join("");
}

// ---------- Boot ----------
(async () => {
  const countries = await loadCountries();
  renderCountryList(countries);
  drawMap(countries);
  loadEvents();
})();
