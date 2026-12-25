// ==========================================================================
// CYPO GLOBAL DIALOGUE — create account / log in (no email code, no approval)
// Used on /dialogue/ (homepage form) and /dialogue/join.html
// Needs /js/supabase-config.js loaded first (supabaseClient)
// ==========================================================================
(function () {
  const ROOM_URL = "/dialogue/room.html";
  const $ = (id) => document.getElementById(id);
  const T = (k) => (window.CYPO_I18N ? window.CYPO_I18N.t(k) : k);

  function setNote(el, msg, kind) {
    if (!el) return;
    el.textContent = msg;
    el.className = "form-note" + (kind ? " " + kind : "");
  }

  function markInvalid(form, name, bad) {
    const field = form.elements[name] && form.elements[name].closest(".field, .check");
    if (field) field.classList.toggle("invalid", bad);
    return bad;
  }

  // Already logged in? Skip the forms.
  supabaseClient.auth.getSession().then(({ data }) => {
    const box = $("alreadyIn");
    if (data.session && box) box.hidden = false;
  });

  // ---------- CREATE ACCOUNT ----------
  const signupForm = $("signupForm");
  if (signupForm) {
    signupForm.querySelectorAll('input[name="photo_consent"]').forEach((r) =>
      r.addEventListener("change", () => r.closest(".consent").classList.remove("invalid")));
    signupForm.querySelectorAll('.check input[type="checkbox"]').forEach((c) =>
      c.addEventListener("change", () => { if (c.checked) c.closest(".check").classList.remove("invalid"); }));
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = signupForm, note = $("signupNote"), btn = f.querySelector("button[type=submit]");
      const v = {
        full_name: f.full_name.value.trim(),
        email: f.email.value.trim().toLowerCase(),
        password: f.password.value,
        country: f.country.value.trim(),
        role: f.role.value,
        child_name: f.child_name ? f.child_name.value.trim() : "",
        child_age: f.child_age && f.child_age.value ? parseInt(f.child_age.value, 10) : null,
        children_count: f.children_count ? parseInt(f.children_count.value, 10) : 1,
      };

      let bad = false;
      bad = markInvalid(f, "full_name", !v.full_name) || bad;
      bad = markInvalid(f, "email", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) || bad;
      bad = markInvalid(f, "password", v.password.length < 6) || bad;
      bad = markInvalid(f, "country", !v.country) || bad;
      bad = markInvalid(f, "role", !v.role) || bad;
      if (f.child_age) bad = markInvalid(f, "child_age", v.child_age !== null && (v.child_age < 2 || v.child_age > 18)) || bad;
      if (f.children_count) bad = markInvalid(f, "children_count", !(v.children_count >= 1 && v.children_count <= 500)) || bad;
      bad = markInvalid(f, "parent_consent", !f.parent_consent.checked) || bad;
      const photo = f.querySelector('input[name="photo_consent"]:checked');
      const photoBox = f.querySelector('input[name="photo_consent"]').closest(".consent");
      photoBox.classList.toggle("invalid", !photo); if (!photo) bad = true;
      if (bad) return setNote(note, T("msg.check"), "err");

      btn.disabled = true; setNote(note, T("msg.creating"));
      const profile = { full_name: v.full_name, country: v.country, role: v.role, child_name: v.child_name || null, child_age: v.child_age, children_count: v.children_count || 1,
        parent_consent: true, photo_consent: photo.value === "yes", consent_at: new Date().toISOString() };

      const { data, error } = await supabaseClient.auth.signUp({
        email: v.email,
        password: v.password,
        options: { data: { ...profile, dialogue: true } }, // kept on the user so the profile can be rebuilt if needed
      });

      if (error) {
        btn.disabled = false;
        const msg = /already registered|already exists/i.test(error.message)
          ? T("msg.exists")
          : T("msg.failed") + " " + error.message;
        return setNote(note, msg, "err");
      }

      // Email confirmation is switched off → we get a session straight away
      if (data.session) {
        const { error: insErr } = await supabaseClient.from("dialogue_participants")
          .insert({ id: data.user.id, email: v.email, ...profile });
        if (insErr && insErr.code !== "23505") console.error(insErr); // 23505 = row already exists
        setNote(note, T("msg.created"), "ok");
        window.location.href = ROOM_URL;
        return;
      }

      // Confirmation still switched on in Supabase (setting not changed yet)
      btn.disabled = false;
      setNote(note, T("msg.confirm"), "ok");
    });
  }

  // ---------- LOG IN ----------
  const loginForm = $("dLoginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = loginForm, note = $("loginNote"), btn = f.querySelector("button[type=submit]");
      const email = f.email.value.trim().toLowerCase(), password = f.password.value;
      if (!email || !password) return setNote(note, T("msg.enter"), "err");

      btn.disabled = true; setNote(note, T("msg.loggingin"));
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (error) return setNote(note, T("msg.wrong"), "err");
      // Dialogue admins go to the admin page
      const { data: adm } = await supabaseClient.from("dialogue_admins").select("id").eq("id", data.user.id).maybeSingle();
      window.location.href = adm ? "/dialogue/admin.html" : ROOM_URL;
    });
  }

  // ---------- Tabs on join.html ----------
  document.querySelectorAll("[data-tab]").forEach((tab) => {
    tab.addEventListener("click", () => showTab(tab.dataset.tab));
  });
  function showTab(name) {
    document.querySelectorAll("[data-tab]").forEach((t) => t.setAttribute("aria-selected", t.dataset.tab === name));
    document.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  }
  if (document.querySelector("[data-tab]")) showTab(location.hash === "#login" ? "login" : "signup");
  window.addEventListener("hashchange", () => document.querySelector("[data-tab]") && showTab(location.hash === "#login" ? "login" : "signup"));
})();
