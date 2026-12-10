// Phone menu for the dashboard + admin sidebars: tap the bar to open/close the list
(function () {
  const side = document.querySelector(".dash-side");
  const btn = side && side.querySelector(".dash-menu-btn");
  if (!btn) return;
  const set = (open) => {
    side.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
  };
  btn.addEventListener("click", (e) => { e.stopPropagation(); set(!side.classList.contains("menu-open")); });
  // Tapping anywhere on the bar (except the logo) toggles too
  side.addEventListener("click", (e) => {
    if (window.innerWidth > 900) return;
    if (e.target.closest("nav a, nav button")) return set(false);   // picked an item -> close
    if (e.target.closest(".brand")) return;
    if (!e.target.closest("nav")) set(!side.classList.contains("menu-open"));
  });
  document.addEventListener("click", (e) => { if (!side.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  window.addEventListener("resize", () => { if (window.innerWidth > 900) set(false); });
})();
