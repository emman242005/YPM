// ==========================================================================
// CYPO GLOBAL DIALOGUE — participant dashboard (/dialogue/room.html)
// Any logged-in account can join. Zoom gets plugged into openRoom() later.
// ==========================================================================
const JOIN_OPENS_MIN = 15;     // Join button opens this many minutes before start
const DEFAULT_DURATION = 60;   // minutes, if the event has none
const T = (k) => (window.CYPO_I18N ? window.CYPO_I18N.t(k) : k);
const LOC = () => (window.CYPO_I18N ? window.CYPO_I18N.locale : undefined);
const pillarName = (p) => T("pillar." + p);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (d, o) => new Intl.DateTimeFormat(LOC(), o).format(d);
const wat = (d) => new Intl.DateTimeFormat(LOC(), { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(d);

let me = null;          // { name, role, country }
let events = [];
let current = null;     // event whose join window is open

// ---------- Who is logged in? ----------
async function loadProfile(user) {
  // 0. Dialogue admin (shows real name + link to the admin panel)
  const { data: adm } = await supabaseClient.from("dialogue_admins").select("full_name").eq("id", user.id).maybeSingle();
  if (adm) {
    const link = document.getElementById("adminLink");
    if (link) link.hidden = false;
    return { name: adm.full_name, role: "moderator", country: "Cameroon" };
  }

  // 1. Dialogue account
  let { data } = await supabaseClient.from("dialogue_participants").select("full_name, role, country, child_name").eq("id", user.id).maybeSingle();
  if (data) return { name: data.full_name, role: data.role, country: data.country, child: data.child_name };

  // 2. Existing CYPO accounts (Kumba enrolment) can join too
  ({ data } = await supabaseClient.from("parents").select("full_name").eq("id", user.id).maybeSingle());
  if (data) return { name: data.full_name, role: "parent", country: "Cameroon" };
  ({ data } = await supabaseClient.from("teachers").select("full_name").eq("id", user.id).maybeSingle());
  if (data) return { name: data.full_name, role: "teacher", country: "Cameroon" };
  ({ data } = await supabaseClient.from("admins").select("id").eq("id", user.id).maybeSingle());
  if (data) return { name: "CYPO Moderator", role: "moderator", country: "Cameroon" };

  // 3. Signed up but the profile row is missing (e.g. confirmed email later): rebuild it
  const m = user.user_metadata || {};
  if (m.full_name) {
    const row = { id: user.id, email: user.email, full_name: m.full_name, country: m.country || "Unknown", role: m.role || "other", child_name: m.child_name || null, child_age: m.child_age || null, children_count: m.children_count || 1 };
    await supabaseClient.from("dialogue_participants").insert(row);
    return { name: row.full_name, role: row.role, country: row.country, child: row.child_name };
  }
  return { name: user.email, role: "other", country: "" };
}

// ---------- Events ----------
async function loadEvents() {
  const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString(); // include sessions that may still be running
  const { data, error } = await supabaseClient.from("dialogue_events")
    .select("id, title, description, pillar, starts_at, duration_min")
    .gte("starts_at", since).order("starts_at").limit(20);
  if (error) console.error(error);
  events = (data || []).map((e) => {
    const start = new Date(e.starts_at);
    const end = new Date(start.getTime() + (e.duration_min || DEFAULT_DURATION) * 60000);
    return { ...e, start, end, opens: new Date(start.getTime() - JOIN_OPENS_MIN * 60000) };
  }).filter((e) => e.end > new Date());
}

function render() {
  const now = new Date();
  current = events.find((e) => now >= e.opens && now < e.end) || null;
  if (current) prefetchLink(current);
  const next = current || events[0] || null;

  const btn = $("joinBtn");
  $("liveBadge").hidden = !current;
  $("soonBadge").hidden = !!current || !next;

  if (!next) {
    $("liveTitle").textContent = T("dash.none");
    $("liveMeta").textContent = T("dash.none.p");
    btn.disabled = true; btn.textContent = T("dash.join");
  } else {
    const pillar = next.pillar ? pillarName(next.pillar) + " · " : "";
    $("liveTitle").textContent = next.title;
    if (current) {
      const started = now >= next.start;
      $("liveMeta").textContent = `${pillar}${T(started ? "dash.started" : "dash.starts")} ${fmt(next.start, { hour: "2-digit", minute: "2-digit" })} ${T("ev.yourtime")} (${wat(next.start)} ${T("ev.camtime")}) · ${T("dash.moderated")}`;
      btn.disabled = false; btn.textContent = T("dash.join");
    } else {
      $("liveMeta").textContent = `${pillar}${fmt(next.start, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} ${T("ev.yourtime")} (${wat(next.start)} ${T("ev.camtime")})`;
      btn.disabled = true; btn.textContent = `${T("dash.opens")} ${fmt(next.opens, { hour: "2-digit", minute: "2-digit" })}`;
    }
  }

  const view = $("dashMain").dataset.view;
  const rest = events.filter((e) => e !== current).slice(0, view === "upcoming" ? 20 : 3);
  $("upcomingList").innerHTML = rest.length
    ? rest.map((e) => `
        <div class="up-row">
          <div class="up-date"><small>${esc(fmt(e.start, { weekday: "short" }))}</small>${esc(fmt(e.start, { day: "numeric" }))}</div>
          <div><b>${esc(e.title)}</b><br><span class="muted">${esc(fmt(e.start, { month: "short", hour: "2-digit", minute: "2-digit" }))} ${T("ev.yourtime")} · ${wat(e.start)} WAT${e.pillar ? " · " + pillarName(e.pillar) : ""}</span></div>
        </div>`).join("")
    : `<p class="muted">${T("dash.noother")}</p>`;
}

// ---------- Room: Zoom link ----------
// The link is fetched in advance once the session is open, so tapping Join can
// open Zoom immediately (phones block new tabs that aren't opened by a direct tap).
let joinUrl = null, joinFor = null, fetching = null;

function prefetchLink(ev) {
  if (!ev) { joinUrl = null; joinFor = null; return Promise.resolve(null); }
  if (joinFor === ev.id && joinUrl) return Promise.resolve(joinUrl);
  if (fetching) return fetching;
  fetching = supabaseClient.rpc("get_dialogue_join_link", { p_event: ev.id }).then(({ data, error }) => {
    if (error) console.error(error);
    joinFor = ev.id; joinUrl = !error && data ? data : null; fetching = null;
    return joinUrl;
  });
  return fetching;
}

let panelState = null;
function setRoomPanel(state) {
  panelState = state;
  const title = $("zoomTitle"), msg = $("zoomMsg"), link = $("zoomLink");
  const keys = {
    opening: ["dash.zoom.opening", "dash.zoom.tip", true],
    ready:   ["dash.zoom.ready", "dash.zoom.readytip", true],
    wait:    ["dash.zoom.wait", null, false],
    nolink:  ["dash.zoom.nolinkT", "dash.zoom.nolink", false],
  }[state];
  title.textContent = T(keys[0]);
  if (keys[1]) { msg.hidden = false; msg.textContent = T(keys[1]); } else msg.hidden = true;
  link.hidden = !(keys[2] && joinUrl);
  if (joinUrl) link.href = joinUrl;
  $("roomPanel").hidden = false;
}

function openRoom(event) {
  if (joinUrl && joinFor === event.id) {
    window.open(joinUrl, "_blank", "noopener");   // direct tap → allowed on phones
    setRoomPanel("opening");
  } else {
    setRoomPanel("wait");
    prefetchLink(event).then((url) => setRoomPanel(url ? "ready" : "nolink"));
  }
  $("roomPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Header ----------
function renderHeader() {
  if (!me) return;
  const first = (me.name || "").split(" ")[0];
  $("welcome").textContent = `${T("dash.welcome")}, ${first}`;
  const roleKey = { parent: "role.parent", teacher: "role.teacher", school: "role.school", "youth-leader": "role.youth", moderator: "role.moderator", other: "role.participant" }[me.role] || "role.participant";
  const country = me.country ? (T("country." + me.country) === "country." + me.country ? me.country : T("country." + me.country)) : "";
  $("whoLine").textContent = [T(roleKey), country, me.child ? `${T("dash.with")} ${me.child}` : ""].filter(Boolean).join(" · ");
  $("tzPill").textContent = T("dash.tz") + " " + Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ");
}

document.addEventListener("cypo:lang", () => { renderHeader(); if (me) render(); if (panelState && !$("roomPanel").hidden) setRoomPanel(panelState); });

// ---------- Sidebar views: Dashboard / Coming up / Room rules ----------
function showView(view) {
  if (!["home", "upcoming", "rules"].includes(view)) view = "home";
  $("dashMain").dataset.view = view;
  document.querySelectorAll(".dash-side [data-view]").forEach((a) => a.classList.toggle("on", a.dataset.view === view));
  if (me) render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll(".dash-side [data-view]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", "#" + a.dataset.view);
    showView(a.dataset.view);
  })
);
showView(location.hash.slice(1));
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));

// ---------- Boot ----------
(async () => {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) { window.location.href = "/dialogue/join.html#login"; return; }

  me = await loadProfile(user);
  renderHeader();

  await loadEvents();
  render();
  $("dashLoading").remove();
  $("dash").hidden = false;

  setInterval(render, 30000);              // flip the Join button on time
  setInterval(async () => { await loadEvents(); render(); }, 5 * 60000);
})();

$("joinBtn").addEventListener("click", () => current && openRoom(current));
$("closeRoom").addEventListener("click", () => ($("roomPanel").hidden = true));
$("logoutBtn").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  window.location.href = "/dialogue/";
});
