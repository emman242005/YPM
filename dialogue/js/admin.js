// ==========================================================================
// CYPO GLOBAL DIALOGUE — Dialogue admin (/dialogue/admin.html)
// Access: accounts listed in public.dialogue_admins only (enforced by Supabase rules)
// All times are entered and shown in Cameroon time (Africa/Douala, UTC+1, no DST)
// ==========================================================================
const COUNTRIES = [["Afghanistan", "004"], ["Albania", "008"], ["Algeria", "012"], ["Angola", "024"], ["Argentina", "032"], ["Armenia", "051"], ["Australia", "036"], ["Austria", "040"], ["Azerbaijan", "031"], ["Bahamas", "044"], ["Bangladesh", "050"], ["Belarus", "112"], ["Belgium", "056"], ["Belize", "084"], ["Benin", "204"], ["Bhutan", "064"], ["Bolivia", "068"], ["Bosnia and Herz.", "070"], ["Botswana", "072"], ["Brazil", "076"], ["Brunei", "096"], ["Bulgaria", "100"], ["Burkina Faso", "854"], ["Burundi", "108"], ["Cambodia", "116"], ["Cameroon", "120"], ["Canada", "124"], ["Central African Rep.", "140"], ["Chad", "148"], ["Chile", "152"], ["China", "156"], ["Colombia", "170"], ["Congo", "178"], ["Costa Rica", "188"], ["Croatia", "191"], ["Cuba", "192"], ["Cyprus", "196"], ["Czechia", "203"], ["Côte d'Ivoire", "384"], ["Dem. Rep. Congo", "180"], ["Denmark", "208"], ["Djibouti", "262"], ["Dominican Rep.", "214"], ["Ecuador", "218"], ["Egypt", "818"], ["El Salvador", "222"], ["Eq. Guinea", "226"], ["Eritrea", "232"], ["Estonia", "233"], ["Ethiopia", "231"], ["Falkland Is.", "238"], ["Fiji", "242"], ["Finland", "246"], ["Fr. S. Antarctic Lands", "260"], ["France", "250"], ["Gabon", "266"], ["Gambia", "270"], ["Georgia", "268"], ["Germany", "276"], ["Ghana", "288"], ["Greece", "300"], ["Greenland", "304"], ["Guatemala", "320"], ["Guinea", "324"], ["Guinea-Bissau", "624"], ["Guyana", "328"], ["Haiti", "332"], ["Honduras", "340"], ["Hungary", "348"], ["Iceland", "352"], ["India", "356"], ["Indonesia", "360"], ["Iran", "364"], ["Iraq", "368"], ["Ireland", "372"], ["Israel", "376"], ["Italy", "380"], ["Jamaica", "388"], ["Japan", "392"], ["Jordan", "400"], ["Kazakhstan", "398"], ["Kenya", "404"], ["Kuwait", "414"], ["Kyrgyzstan", "417"], ["Laos", "418"], ["Latvia", "428"], ["Lebanon", "422"], ["Lesotho", "426"], ["Liberia", "430"], ["Libya", "434"], ["Lithuania", "440"], ["Luxembourg", "442"], ["Macedonia", "807"], ["Madagascar", "450"], ["Malawi", "454"], ["Malaysia", "458"], ["Mali", "466"], ["Mauritania", "478"], ["Mexico", "484"], ["Moldova", "498"], ["Mongolia", "496"], ["Montenegro", "499"], ["Morocco", "504"], ["Mozambique", "508"], ["Myanmar", "104"], ["Namibia", "516"], ["Nepal", "524"], ["Netherlands", "528"], ["New Caledonia", "540"], ["New Zealand", "554"], ["Nicaragua", "558"], ["Niger", "562"], ["Nigeria", "566"], ["North Korea", "408"], ["Norway", "578"], ["Oman", "512"], ["Pakistan", "586"], ["Palestine", "275"], ["Panama", "591"], ["Papua New Guinea", "598"], ["Paraguay", "600"], ["Peru", "604"], ["Philippines", "608"], ["Poland", "616"], ["Portugal", "620"], ["Puerto Rico", "630"], ["Qatar", "634"], ["Romania", "642"], ["Russia", "643"], ["Rwanda", "646"], ["S. Sudan", "728"], ["Saudi Arabia", "682"], ["Senegal", "686"], ["Serbia", "688"], ["Sierra Leone", "694"], ["Slovakia", "703"], ["Slovenia", "705"], ["Solomon Is.", "090"], ["Somalia", "706"], ["South Africa", "710"], ["South Korea", "410"], ["Spain", "724"], ["Sri Lanka", "144"], ["Sudan", "729"], ["Suriname", "740"], ["Sweden", "752"], ["Switzerland", "756"], ["Syria", "760"], ["Taiwan", "158"], ["Tajikistan", "762"], ["Tanzania", "834"], ["Thailand", "764"], ["Timor-Leste", "626"], ["Togo", "768"], ["Trinidad and Tobago", "780"], ["Tunisia", "788"], ["Turkey", "792"], ["Turkmenistan", "795"], ["Uganda", "800"], ["Ukraine", "804"], ["United Arab Emirates", "784"], ["United Kingdom", "826"], ["United States of America", "840"], ["Uruguay", "858"], ["Uzbekistan", "860"], ["Vanuatu", "548"], ["Venezuela", "862"], ["Vietnam", "704"], ["W. Sahara", "732"], ["Yemen", "887"], ["Zambia", "894"], ["Zimbabwe", "716"], ["eSwatini", "748"]]; // [name, ISO numeric] — same names/codes as the map
const PILLARS = { "peace": "Peace", "conflict-resolution": "Conflict Resolution", "emotional-regulation": "Emotional Regulation" };
const ROLES = { parent: "Parent / guardian", teacher: "Teacher", school: "School", "youth-leader": "Youth leader", other: "Other" };
const TZ = "Africa/Douala";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const db = supabaseClient;

let sessions = [], countries = [], people = [], links = {};   // links: event id -> Zoom URL
const ZOOM_RX = /^https:\/\/([a-z0-9-]+\.)*zoom\.us\/\S+$/i;

// ---------- time helpers (Cameroon time) ----------
const watParts = (iso) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
};
const watToIso = (date, time) => new Date(`${date}T${time}:00+01:00`).toISOString();
const watLabel = (iso) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayLabel = (iso) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

function toast(msg, bad) {
  const t = $("toast");
  t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 3200);
}
function note(id, msg, kind) { const el = $(id); el.textContent = msg; el.className = "form-note" + (kind ? " " + kind : ""); }

// ---------- views ----------
function show(view) {
  ["loginView", "deniedView", "appView"].forEach((v) => ($(v).hidden = v !== view));
  const l = $("bootLoading"); if (l) l.remove();
}

function showTab(name) {
  if (!["sessions", "countries", "participants", "feedback"].includes(name)) name = "sessions";
  document.querySelectorAll(".dash-side [data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((p) => (p.hidden = p.dataset.panel !== name));
  $("admTitle").textContent = { sessions: "Sessions", countries: "Countries", participants: "Participants", feedback: "Feedback" }[name];
}
document.querySelectorAll(".dash-side [data-tab]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault(); history.replaceState(null, "", "#" + a.dataset.tab); showTab(a.dataset.tab);
}));
window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));

// ---------- auth ----------
async function boot() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return show("loginView");
  const { data: adm } = await db.from("dialogue_admins").select("full_name").eq("id", user.id).maybeSingle();
  if (!adm) { $("deniedEmail").textContent = user.email; return show("deniedView"); }
  $("admName").textContent = adm.full_name;
  show("appView");
  showTab(location.hash.slice(1));
  fillCountryPicker();
  await Promise.all([loadSessions(), loadCountries(), loadPeople(), loadFeedback()]);
}

$("admLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector("button");
  btn.disabled = true; note("admLoginNote", "Logging in…");
  const { error } = await db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
  btn.disabled = false;
  if (error) return note("admLoginNote", "Wrong email or password.", "err");
  note("admLoginNote", "");
  boot();
});
document.querySelectorAll("[data-logout]").forEach((b) => b.addEventListener("click", async () => {
  await db.auth.signOut(); location.href = "/dialogue/admin.html";
}));

// ---------- sessions ----------
async function loadSessions() {
  const { data, error } = await db.from("dialogue_events")
    .select("id, title, description, pillar, starts_at, duration_min, is_published")
    .order("starts_at", { ascending: true });
  if (error) { console.error(error); toast("Could not load sessions: " + error.message, true); return; }
  sessions = data || [];
  const { data: l, error: lErr } = await db.from("dialogue_event_links").select("event_id, join_url");
  if (lErr) console.error(lErr);
  links = Object.fromEntries((l || []).map((x) => [x.event_id, x.join_url]));
  renderSessions();
}

function statusOf(s) {
  const now = Date.now(), start = new Date(s.starts_at).getTime(), end = start + (s.duration_min || 60) * 60000;
  if (!s.is_published) return ["Hidden", "st-hidden"];
  if (now >= start - 15 * 60000 && now < end) return ["Live / open", "st-live"];
  if (now >= end) return ["Finished", "st-past"];
  return ["Upcoming", "st-up"];
}

function renderSessions() {
  const showPast = $("showPast").checked, now = Date.now();
  const list = sessions.filter((s) => showPast || new Date(s.starts_at).getTime() + (s.duration_min || 60) * 60000 > now);
  $("stUpcoming").textContent = sessions.filter((s) => s.is_published && new Date(s.starts_at).getTime() > now).length;
  $("sessionRows").innerHTML = list.length ? list.map((s) => {
    const [label, cls] = statusOf(s);
    return `<tr>
      <td class="nowrap">${esc(watLabel(s.starts_at))}</td>
      <td><b>${esc(s.title)}</b>${s.description ? `<br><span class="muted small">${esc(s.description)}</span>` : ""}</td>
      <td>${esc(PILLARS[s.pillar] || "—")}</td>
      <td class="nowrap">${s.duration_min || 60} min</td>
      <td class="nowrap">${links[s.id] ? '<span class="badge st-zoom">Zoom ✓</span>' : '<span class="badge st-nolink">No link</span>'}</td>
      <td><span class="badge ${cls}">${label}</span></td>
      <td class="row-actions">
        <button type="button" data-act="edit" data-id="${s.id}">Edit</button>
        <button type="button" data-act="toggle" data-id="${s.id}">${s.is_published ? "Hide" : "Publish"}</button>
        <button type="button" data-act="delete" data-id="${s.id}" class="danger">Delete</button>
      </td></tr>`;
  }).join("") : `<tr><td colspan="7" class="muted">No ${showPast ? "" : "upcoming "}sessions yet. Add one above.</td></tr>`;
}
$("showPast").addEventListener("change", renderSessions);

function resetSessionForm() {
  const f = $("sessionForm");
  f.reset(); f.id.value = ""; f.duration.value = 60; f.published.checked = true;
  $("sessionFormTitle").textContent = "Add a session";
  $("sessionSubmit").textContent = "Add session";
  $("sessionCancel").hidden = true;
  f.querySelectorAll(".invalid").forEach((x) => x.classList.remove("invalid"));
}
$("sessionCancel").addEventListener("click", () => { resetSessionForm(); note("sessionNote", ""); });

$("sessionForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const v = { title: f.title.value.trim(), date: f.date.value, time: f.time.value, dur: parseInt(f.duration.value, 10) };
  let bad = false;
  const zoom = f.zoom.value.trim();
  [["title", !v.title], ["date", !v.date], ["time", !v.time], ["duration", !(v.dur >= 15 && v.dur <= 240)], ["zoom", !!zoom && !ZOOM_RX.test(zoom)]].forEach(([n, b]) => {
    f[n].closest(".field").classList.toggle("invalid", b); if (b) bad = true;
  });
  if (bad) return note("sessionNote", zoom && !ZOOM_RX.test(zoom) ? "The Zoom link must start with https:// and be a zoom.us link." : "Please fill in the highlighted fields.", "err");

  const row = {
    title: v.title,
    pillar: f.pillar.value,
    starts_at: watToIso(v.date, v.time),
    duration_min: v.dur,
    description: f.description.value.trim() || null,
    is_published: f.published.checked,
  };
  const editing = f.id.value;
  if (!editing && new Date(row.starts_at) < new Date()) return note("sessionNote", "That date and time is in the past (Cameroon time).", "err");

  $("sessionSubmit").disabled = true; note("sessionNote", "Saving…");
  const q = editing
    ? db.from("dialogue_events").update(row).eq("id", editing).select("id").single()
    : db.from("dialogue_events").insert(row).select("id").single();
  const { data: saved, error } = await q;
  if (error) { $("sessionSubmit").disabled = false; return note("sessionNote", "Could not save: " + error.message, "err"); }

  // Zoom link lives in its own private table
  const eventId = (saved && saved.id) || editing;
  const linkRes = zoom
    ? await db.from("dialogue_event_links").upsert({ event_id: eventId, join_url: zoom, updated_at: new Date().toISOString() })
    : await db.from("dialogue_event_links").delete().eq("event_id", eventId);
  $("sessionSubmit").disabled = false;
  if (linkRes.error) return note("sessionNote", "Session saved, but the Zoom link could not be saved: " + linkRes.error.message, "err");
  note("sessionNote", "");
  toast(editing ? "Session updated." : "Session added. It is now on the website.");
  resetSessionForm();
  loadSessions();
});

$("sessionRows").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const s = sessions.find((x) => String(x.id) === b.dataset.id); if (!s) return;
  if (b.dataset.act === "edit") {
    const f = $("sessionForm"), p = watParts(s.starts_at);
    f.id.value = s.id; f.title.value = s.title; f.pillar.value = s.pillar || "peace";
    f.date.value = p.date; f.time.value = p.time; f.duration.value = s.duration_min || 60;
    f.description.value = s.description || ""; f.published.checked = !!s.is_published;
    f.zoom.value = links[s.id] || "";
    $("sessionFormTitle").textContent = "Edit session";
    $("sessionSubmit").textContent = "Save changes";
    $("sessionCancel").hidden = false;
    f.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (b.dataset.act === "toggle") {
    const { error } = await db.from("dialogue_events").update({ is_published: !s.is_published }).eq("id", s.id);
    if (error) return toast("Could not update: " + error.message, true);
    toast(s.is_published ? "Session hidden from the website." : "Session published.");
    loadSessions();
  }
  if (b.dataset.act === "delete") {
    if (!confirm(`Delete "${s.title}"? This cannot be undone.`)) return;
    const { error } = await db.from("dialogue_events").delete().eq("id", s.id);
    if (error) return toast("Could not delete: " + error.message, true);
    toast("Session deleted.");
    loadSessions();
  }
});

// ---------- countries ----------
function fillCountryPicker() {
  const taken = new Set(countries.map((c) => c.iso_numeric));
  $("cPick").innerHTML = `<option value="">Choose a country…</option>` +
    COUNTRIES.filter(([, id]) => !taken.has(id)).map(([n, id]) => `<option value="${id}">${esc(n)}</option>`).join("");
}

async function loadCountries() {
  const { data, error } = await db.from("dialogue_countries").select("id, name, iso_numeric, status, joined_at").order("name");
  if (error) { console.error(error); toast("Could not load countries: " + error.message, true); return; }
  countries = data || [];
  $("stCountries").textContent = countries.length;
  $("countryRows").innerHTML = countries.length ? countries.map((c) => `<tr>
      <td><b>${esc(c.name)}</b></td>
      <td><span class="badge ${c.status === "host" ? "st-host" : "st-up"}">${c.status === "host" ? "Host" : "Participating"}</span></td>
      <td class="nowrap">${c.joined_at ? esc(dayLabel(c.joined_at + "T12:00:00Z")) : "—"}</td>
      <td class="row-actions">
        <button type="button" data-act="toggle" data-id="${c.id}">${c.status === "host" ? "Make participating" : "Make host"}</button>
        <button type="button" data-act="delete" data-id="${c.id}" class="danger">Remove</button>
      </td></tr>`).join("") : `<tr><td colspan="4" class="muted">No countries yet.</td></tr>`;
  fillCountryPicker();
}

$("countryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = $("cPick").value;
  if (!id) return note("countryNote", "Choose a country first.", "err");
  const name = COUNTRIES.find((c) => c[1] === id)[0];
  const { error } = await db.from("dialogue_countries").insert({ name, iso_numeric: id, status: $("cStatus").value });
  if (error) return note("countryNote", "Could not add: " + error.message, "err");
  note("countryNote", "");
  toast(`${name} is now on the map.`);
  e.target.reset();
  loadCountries();
});

$("countryRows").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const c = countries.find((x) => String(x.id) === b.dataset.id); if (!c) return;
  if (b.dataset.act === "toggle") {
    const { error } = await db.from("dialogue_countries").update({ status: c.status === "host" ? "participating" : "host" }).eq("id", c.id);
    if (error) return toast("Could not update: " + error.message, true);
  }
  if (b.dataset.act === "delete") {
    if (!confirm(`Remove ${c.name} from the map?`)) return;
    const { error } = await db.from("dialogue_countries").delete().eq("id", c.id);
    if (error) return toast("Could not remove: " + error.message, true);
    toast(`${c.name} removed from the map.`);
  }
  loadCountries();
});

// ---------- participants ----------
async function loadPeople() {
  const { data, error } = await db.from("dialogue_participants")
    .select("id, full_name, email, country, role, child_name, child_age, children_count, parent_consent, photo_consent, consent_at, created_at").order("created_at", { ascending: false });
  if (error) { console.error(error); toast("Could not load participants: " + error.message, true); return; }
  people = data || [];
  $("stPeople").textContent = people.length;
  $("stKids").textContent = people.reduce((n, p) => n + (p.children_count || 1), 0);
  renderPeople();
}

function renderPeople() {
  const q = $("pSearch").value.trim().toLowerCase();
  const list = people.filter((p) => !q || [p.full_name, p.email, p.country, ROLES[p.role], p.child_name].join(" ").toLowerCase().includes(q));
  $("peopleRows").innerHTML = list.length ? list.map((p) => `<tr>
      <td><b>${esc(p.full_name)}</b></td>
      <td><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></td>
      <td>${esc(p.country)}</td>
      <td>${esc(ROLES[p.role] || p.role)}</td>
      <td class="nowrap"><b>${p.children_count || 1}</b></td>
      <td class="nowrap">${p.photo_consent === true ? '<span class="badge st-zoom">Yes</span>' : p.photo_consent === false ? '<span class="badge st-nolink">No</span>' : '<span class="muted">Not asked</span>'}</td>
      <td>${p.child_name ? esc(p.child_name) + (p.child_age ? ` (${p.child_age})` : "") : '<span class="muted">—</span>'}</td>
      <td class="nowrap">${esc(dayLabel(p.created_at))}</td>
      <td class="row-actions"><button type="button" data-act="delete" data-id="${p.id}" class="danger">Remove</button></td>
    </tr>`).join("") : `<tr><td colspan="9" class="muted">${people.length ? "No matches." : "No participant accounts yet."}</td></tr>`;
}
$("pSearch").addEventListener("input", renderPeople);

$("peopleRows").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act=delete]"); if (!b) return;
  const p = people.find((x) => x.id === b.dataset.id); if (!p) return;
  if (!confirm(`Remove ${p.full_name}'s dialogue profile? They will no longer appear in this list.`)) return;
  const { error } = await db.from("dialogue_participants").delete().eq("id", p.id);
  if (error) return toast("Could not remove: " + error.message, true);
  toast("Profile removed.");
  loadPeople();
});

$("pExport").addEventListener("click", () => {
  const head = ["Name", "Email", "Country", "Role", "Children", "Parent consent", "Photo consent", "Child name", "Child age", "Joined"];
  const rows = people.map((p) => [p.full_name, p.email, p.country, ROLES[p.role] || p.role, p.children_count || 1, p.parent_consent === true ? "Yes" : "Not asked", p.photo_consent === true ? "Yes" : p.photo_consent === false ? "No" : "Not asked", p.child_name || "", p.child_age || "", dayLabel(p.created_at)]);
  const csv = [head, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `cypo-dialogue-participants-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});

// ---------- feedback ----------
const FB_Q = [
  ["q1_talked", "1. Did your child talk with you about the dialogue afterwards?", { "yes": "Yes", "a-little": "A little", "no": "No" }],
  ["q2_interest", "2. Since the dialogue, has your child shown interest in talking to children from other countries again?", { "yes": "Yes", "not-sure": "Not sure", "no": "No" }],
  ["q3_peace_asked", "3. Since the dialogue, has your child said or asked anything about what peace means?", { "yes": "Yes", "not-sure": "Not sure", "no": "No" }],
  ["q4_understands", "4. Does your child seem to understand a little more about what peace means and what they can do to make peace?", { "yes": "Yes", "not-sure": "Not sure", "no": "No" }],
  ["q5_recommend", "5. Would you recommend the dialogue to another parent or school, and join the next session?", { "yes": "Yes", "maybe": "Maybe", "no": "No" }],
];
const FB_ROLES = { parent: "Parent", guardian: "Guardian", teacher: "Teacher", "school-admin": "School administrator" };
let feedback = [];

async function loadFeedback() {
  const { data, error } = await db.from("dialogue_feedback")
    .select("id, created_at, country, respondent_role, q1_talked, q2_interest, q3_peace_asked, q4_understands, q5_recommend")
    .order("created_at", { ascending: false });
  if (error) { console.error(error); $("fbSummary").innerHTML = `<p class="muted">Could not load feedback: ${esc(error.message)}</p>`; return; }
  feedback = data || [];
  renderFeedback();
}

function renderFeedback() {
  const n = feedback.length;
  $("fbCount").textContent = n ? `· ${n} response${n === 1 ? "" : "s"}` : "";
  if (!n) {
    $("fbSummary").innerHTML = `<p class="muted">No feedback yet. After the dialogue, parents and teachers can send it from the button at the bottom of the dialogue page.</p>`;
    $("fbRows").innerHTML = `<tr><td colspan="8" class="muted">No responses yet.</td></tr>`;
    return;
  }
  $("fbSummary").innerHTML = FB_Q.map(([key, label, opts]) => {
    const bars = Object.entries(opts).map(([v, name]) => {
      const c = feedback.filter((f) => f[key] === v).length, pct = Math.round((c / n) * 100);
      return `<div class="fb-bar"><span class="fb-bar-name">${name}</span><span class="fb-bar-track"><span class="fb-bar-fill fb-${v}" style="width:${pct}%"></span></span><span class="fb-bar-val">${c} · ${pct}%</span></div>`;
    }).join("");
    return `<div class="fb-qsum"><p class="fb-qtext">${esc(label)}</p>${bars}</div>`;
  }).join("");
  const short = (key, v) => (FB_Q.find((q) => q[0] === key)[2][v] || v);
  $("fbRows").innerHTML = feedback.map((f) => `<tr>
      <td class="nowrap">${esc(dayLabel(f.created_at))}</td>
      <td>${esc(f.country)}</td>
      <td>${esc(FB_ROLES[f.respondent_role] || f.respondent_role)}</td>
      ${FB_Q.map(([k]) => `<td class="nowrap">${esc(short(k, f[k]))}</td>`).join("")}
    </tr>`).join("");
}

$("fbExport").addEventListener("click", () => {
  const head = ["Date", "Country", "You are", ...FB_Q.map((q) => q[1])];
  const rows = feedback.map((f) => [dayLabel(f.created_at), f.country, FB_ROLES[f.respondent_role] || f.respondent_role, ...FB_Q.map(([k, , o]) => o[f[k]] || f[k])]);
  const csv = [head, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `cypo-dialogue-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});


boot();
