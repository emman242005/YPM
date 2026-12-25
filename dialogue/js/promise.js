// ==========================================================================
// CYPO GLOBAL DIALOGUE — "My Peace Promise" card
// Draws the card on a canvas from what the child types. Nothing is sent to a
// server: printing and saving happen on the device.
// ==========================================================================
(function () {
  const W = 1570, H = 2254;                       // template size (px)
  const GREEN = "#6c9a42", GREY = "#3b3b3b", SOFT = "#555555", INK = "#26466d";
  const canvas = document.getElementById("ppCanvas");
  const ctx = canvas.getContext("2d");
  const card = document.getElementById("ppCard");
  const kept = document.getElementById("ppKept");
  const KEY = "cypo_peace_promise";
  const txt = document.getElementById("ppText");
  const code = document.getElementById("ppCode");
  const country = document.getElementById("ppCountry");
  const printImg = document.getElementById("ppPrintImg");

  canvas.width = W; canvas.height = H;
  const tpl = new Image();
  tpl.src = "/dialogue/assets/peace-promise-template.jpg";

  function wrap(text, font, maxW) {
    ctx.font = font;
    const out = [];
    text.split(/\n/).forEach((para) => {
      let line = "";
      para.split(/\s+/).filter(Boolean).forEach((w) => {
        const test = line ? line + " " + w : w;
        if (ctx.measureText(test).width <= maxW) { line = test; return; }
        if (line) out.push(line);
        // a single very long word: break it
        while (ctx.measureText(w).width > maxW) {
          let i = w.length; while (i > 1 && ctx.measureText(w.slice(0, i)).width > maxW) i--;
          out.push(w.slice(0, i)); w = w.slice(i);
        }
        line = w;
      });
      if (line) out.push(line);
    });
    return out;
  }

  function dotted(x1, x2, y) {
    ctx.save(); ctx.fillStyle = "#2e2e2e";
    for (let x = x1; x <= x2; x += 13) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function countryName() { return (country.value || "").trim(); }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (tpl.complete && tpl.naturalWidth) ctx.drawImage(tpl, 0, 0, W, H);
    else { ctx.fillStyle = "#fdfcf3"; ctx.fillRect(0, 0, W, H); }
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";

    // heading + sentence
    ctx.fillStyle = GREEN; ctx.font = "700 150px Fredoka, 'Arial Rounded MT Bold', sans-serif";
    ctx.fillText("MY PEACE PROMISE", W / 2, 1052);
    ctx.fillStyle = GREY; ctx.font = "500 74px Quicksand, sans-serif";
    ctx.fillText("Peace starts with me when I", W / 2, 1222);

    // the promise, written on four dotted lines
    const lineY = [1400, 1560, 1720, 1880], X1 = 140, X2 = 1430;
    const value = (txt.value || "").trim();
    let size = 76, lines = [];
    while (size >= 44) {
      lines = wrap(value, `400 ${size}px 'Patrick Hand', 'Comic Sans MS', cursive`, X2 - X1 - 20);
      if (lines.length <= 4) break;
      size -= 4;
    }
    ctx.textAlign = "left"; ctx.fillStyle = INK;
    ctx.font = `400 ${size}px 'Patrick Hand', 'Comic Sans MS', cursive`;
    lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, X1 + 10, lineY[i] - 18));
    lineY.forEach((y) => dotted(X1, X2, y));

    // child code + country
    ctx.fillStyle = GREY; ctx.font = "500 48px Quicksand, sans-serif";
    const cLabel = "Child code: C";
    ctx.fillText(cLabel, 152, 2042);
    const cx = 152 + ctx.measureText(cLabel).width + 4;
    const cv = (code.value || "").trim();
    ctx.fillStyle = INK; ctx.font = "400 58px 'Patrick Hand', cursive";
    const cw = Math.max(110, ctx.measureText(cv).width + 20);
    ctx.fillText(cv, cx + 6, 2036);
    ctx.fillStyle = GREY; ctx.fillRect(cx, 2048, cw, 4);

    ctx.font = "500 48px Quicksand, sans-serif";
    const kLabel = "Country:";
    const kx = 816;
    ctx.fillText(kLabel, kx, 2042);
    const kx2 = kx + ctx.measureText(kLabel).width + 18, kEnd = 1420;
    let name = countryName(), ks = 58;
    ctx.fillStyle = INK;
    do { ctx.font = `400 ${ks}px 'Patrick Hand', cursive`; ks -= 2; } while (ctx.measureText(name).width > kEnd - kx2 - 10 && ks > 30);
    ctx.fillText(name, kx2 + 6, 2036);
    ctx.fillStyle = GREY; ctx.fillRect(kx2, 2048, kEnd - kx2, 4);

    // footer
    ctx.fillStyle = "#222"; ctx.font = "500 40px Quicksand, sans-serif";
    ctx.fillText("CYPO - Every Child a Peacemaker, Every Community at Peace", 252, 2212);

  }

  // the writing area: shrink the handwriting so it always fits the 4 lines
  function fit() {
    let fs = 76;
    txt.style.setProperty("--fs", fs);
    while (txt.scrollHeight > txt.clientHeight + 2 && fs > 44) { fs -= 4; txt.style.setProperty("--fs", fs); }
    if (txt.scrollHeight > txt.clientHeight + 2) {          // still too long: undo the last characters
      while (txt.value && txt.scrollHeight > txt.clientHeight + 2) txt.value = txt.value.slice(0, -1);
    }
  }

  // keep the card on this device
  function store() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ text: txt.value, code: code.value, country: country.value }));
      kept.hidden = !(txt.value || code.value || country.value);
    } catch (e) {}
  }
  function restore() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (d) { txt.value = d.text || ""; code.value = d.code || ""; country.value = d.country || ""; kept.hidden = !(d.text || d.code || d.country); }
    } catch (e) {}
  }

  restore();
  const fonts = ["700 150px Fredoka", "500 74px Quicksand", "400 76px 'Patrick Hand'"];
  Promise.all(fonts.map((f) => (document.fonts ? document.fonts.load(f) : Promise.resolve())))
    .catch(() => {}).then(() => { fit(); draw(); });
  tpl.onload = draw;
  txt.addEventListener("keydown", (e) => {              // no 5th line
    if (e.key === "Enter" && (txt.value.match(/\n/g) || []).length >= 3) e.preventDefault();
  });
  [txt, code, country].forEach((el) => el.addEventListener("input", () => {
    el.classList.remove("invalid");
    if (el === txt) fit();
    store(); draw();
  }));
  window.addEventListener("resize", fit);

  function missing() {
    if (txt.value.trim()) return false;
    txt.classList.add("invalid"); txt.focus();
    return true;
  }

  document.getElementById("ppClear").addEventListener("click", () => {
    if ((txt.value || code.value || country.value) && !window.confirm(window.CYPO_I18N ? CYPO_I18N.t("pp.clear.q") : "Start a new card?")) return;
    txt.value = code.value = country.value = "";
    txt.classList.remove("invalid"); fit(); store(); draw(); txt.focus();
  });

  document.getElementById("ppPrint").addEventListener("click", () => {
    if (missing()) return;
    draw();
    printImg.onload = () => { printImg.onload = null; setTimeout(() => window.print(), 60); };
    printImg.src = canvas.toDataURL("image/jpeg", 0.95);
  });

  document.getElementById("ppSave").addEventListener("click", () => {
    if (missing()) return;
    draw();
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "my-peace-promise.png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  });
})();
