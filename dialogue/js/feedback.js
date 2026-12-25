// ==========================================================================
// CYPO GLOBAL DIALOGUE — parent & teacher feedback form (/dialogue/feedback.html)
// Saves to public.dialogue_feedback (anyone can send; only Dialogue admins can read)
// ==========================================================================
(function () {
  const $ = (id) => document.getElementById(id);
  const T = (k) => (window.CYPO_I18N ? window.CYPO_I18N.t(k) : k);
  const form = $("fbForm"), note = $("fbNote"), btn = $("fbSubmit");
  const RADIOS = ["respondent_role", "q1_talked", "q2_interest", "q3_peace_asked", "q4_understands", "q5_recommend"];

  form.addEventListener("change", (e) => {        // clear the red mark once answered
    const box = e.target.closest(".fb-q, .field");
    if (box) box.classList.remove("invalid");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    note.className = "form-note"; note.textContent = "";
    const row = { country: form.country.value.trim() };
    let firstBad = null;
    const mark = (el, bad) => { el.classList.toggle("invalid", bad); if (bad && !firstBad) firstBad = el; };
    mark(form.country.closest(".field"), row.country.length < 2);
    RADIOS.forEach((n) => {
      const picked = form.querySelector(`input[name="${n}"]:checked`);
      row[n] = picked ? picked.value : null;
      mark(form.querySelector(`[data-q="${n}"]`), !picked);
    });
    if (firstBad) {
      note.classList.add("err"); note.textContent = T("fbf.missing");
      firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    btn.disabled = true; btn.textContent = T("fbf.sending");
    let error = null;
    try { ({ error } = await supabaseClient.from("dialogue_feedback").insert(row)); }
    catch (err) { error = err; }
    btn.disabled = false; btn.textContent = T("fbf.submit");
    if (error) { console.error(error); note.classList.add("err"); note.textContent = T("fbf.fail"); return; }

    form.hidden = true;
    const thanks = $("fbThanks"); thanks.hidden = false; thanks.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
