// ==========================================================================
// CYPO GLOBAL DIALOGUE — participant dashboard (/dialogue/room.html)
// Any logged-in account can join. Zoom gets plugged into openRoom() later.
// ==========================================================================
const JOIN_OPENS_MIN = 15;     // Join button opens this many minutes before start
const DEFAULT_DURATION = 60;   // minutes, if the event has none
const PILLARS = { "peace": "Peace", "conflict-resolution": "Conflict Resolution", "emotional-regulation": "Emotional Regulation" };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (d, o) => new Intl.DateTimeFormat(undefined, o).format(d);
const wat = (d) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(d);

let me = null;          // { name, role, country }
let events = [];
let current = null;     // event whose join window is open

// ---------- Who is logged in? ----------
async function loadProfile(user) {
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
    const row = { id: user.id, email: user.email, full_name: m.full_name, country: m.country || "Unknown", role: m.role || "other", child_name: m.child_name || null, child_age: m.child_age || null };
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
  const next = current || events[0] || null;

  const btn = $("joinBtn");
  $("liveBadge").hidden = !current;
  $("soonBadge").hidden = !!current || !next;

  if (!next) {
    $("liveTitle").textContent = "No dialogue right now";
    $("liveMeta").textContent = "When a dialogue is scheduled, it will appear here. The Join button opens 15 minutes before the start.";
    btn.disabled = true; btn.textContent = "▶ Join live dialogue";
  } else {
    const pillar = next.pillar ? PILLARS[next.pillar] + " · " : "";
    $("liveTitle").textContent = next.title;
    if (current) {
      const started = now >= next.start;
      $("liveMeta").textContent = `${pillar}${started ? "Started" : "Starts"} ${fmt(next.start, { hour: "2-digit", minute: "2-digit" })} your time (${wat(next.start)} Cameroon time) · Moderated by CYPO`;
      btn.disabled = false; btn.textContent = "▶ Join live dialogue";
    } else {
      $("liveMeta").textContent = `${pillar}${fmt(next.start, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} your time (${wat(next.start)} Cameroon time)`;
      btn.disabled = true; btn.textContent = `Opens ${fmt(next.opens, { hour: "2-digit", minute: "2-digit" })}`;
    }
  }

  const rest = events.filter((e) => e !== current).slice(0, 5);
  $("upcomingList").innerHTML = rest.length
    ? rest.map((e) => `
        <div class="up-row">
          <div class="up-date"><small>${esc(fmt(e.start, { weekday: "short" }))}</small>${esc(fmt(e.start, { day: "numeric" }))}</div>
          <div><b>${esc(e.title)}</b><br><span class="muted">${esc(fmt(e.start, { month: "short", hour: "2-digit", minute: "2-digit" }))} your time · ${wat(e.start)} WAT${e.pillar ? " · " + PILLARS[e.pillar] : ""}</span></div>
        </div>`).join("")
    : `<p class="muted">No other dialogues scheduled yet.</p>`;
}

// ---------- Room ----------
// Zoom Meeting SDK will be plugged in here (next step).
function openRoom(event) {
  $("roomPanel").hidden = false;
  $("roomPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Boot ----------
(async () => {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) { window.location.href = "/dialogue/join.html#login"; return; }

  me = await loadProfile(user);
  const first = (me.name || "").split(" ")[0];
  $("welcome").textContent = `Welcome, ${first}`;
  const roleLabel = { parent: "Parent / guardian", teacher: "Teacher", school: "School", "youth-leader": "Youth leader", moderator: "Moderator", other: "Participant" }[me.role] || "Participant";
  $("whoLine").textContent = [roleLabel, me.country, me.child ? `with ${me.child}` : ""].filter(Boolean).join(" · ");
  $("tzPill").textContent = "Your time zone: " + Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ");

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
