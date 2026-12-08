// ==========================================================================
// CYPO GLOBAL DIALOGUE — create account / log in (no email code, no approval)
// Used on /dialogue/ (homepage form) and /dialogue/join.html
// Needs /js/supabase-config.js loaded first (supabaseClient)
// ==========================================================================
(function () {
  const ROOM_URL = "/dialogue/room.html";
  const $ = (id) => document.getElementById(id);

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
      };

      let bad = false;
      bad = markInvalid(f, "full_name", !v.full_name) || bad;
      bad = markInvalid(f, "email", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) || bad;
      bad = markInvalid(f, "password", v.password.length < 6) || bad;
      bad = markInvalid(f, "country", !v.country) || bad;
      bad = markInvalid(f, "role", !v.role) || bad;
      if (f.child_age) bad = markInvalid(f, "child_age", v.child_age !== null && (v.child_age < 2 || v.child_age > 18)) || bad;
      bad = markInvalid(f, "agree", !f.agree.checked) || bad;
      if (bad) return setNote(note, "Please check the highlighted fields (password: at least 6 characters).", "err");

      btn.disabled = true; setNote(note, "Creating your account…");
      const profile = { full_name: v.full_name, country: v.country, role: v.role, child_name: v.child_name || null, child_age: v.child_age };

      const { data, error } = await supabaseClient.auth.signUp({
        email: v.email,
        password: v.password,
        options: { data: { ...profile, dialogue: true } }, // kept on the user so the profile can be rebuilt if needed
      });

      if (error) {
        btn.disabled = false;
        const msg = /already registered|already exists/i.test(error.message)
          ? "This email already has an account. Use Log in instead."
          : "Could not create the account: " + error.message;
        return setNote(note, msg, "err");
      }

      // Email confirmation is switched off → we get a session straight away
      if (data.session) {
        const { error: insErr } = await supabaseClient.from("dialogue_participants")
          .insert({ id: data.user.id, email: v.email, ...profile });
        if (insErr && insErr.code !== "23505") console.error(insErr); // 23505 = row already exists
        setNote(note, "Account created! Taking you to your dialogue page…", "ok");
        window.location.href = ROOM_URL;
        return;
      }

      // Confirmation still switched on in Supabase (setting not changed yet)
      btn.disabled = false;
      setNote(note, "Account created. Please confirm your email, then log in.", "ok");
    });
  }

  // ---------- LOG IN ----------
  const loginForm = $("dLoginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = loginForm, note = $("loginNote"), btn = f.querySelector("button[type=submit]");
      const email = f.email.value.trim().toLowerCase(), password = f.password.value;
      if (!email || !password) return setNote(note, "Enter your email and password.", "err");

      btn.disabled = true; setNote(note, "Logging in…");
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (error) return setNote(note, "Wrong email or password.", "err");
      window.location.href = ROOM_URL;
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
